import faker from 'faker'
import fs from 'fs'
import {InvoiceItemType, SubscriptionChannel} from '../../client/types/constEnums'
import adjustUserCount from '../billing/helpers/adjustUserCount'
import {getNewDataLoader} from '../dataloader/getNewDataLoader'
import getKysely from '../postgres/getKysely'
import acceptTeamInvitation from '../safeMutations/acceptTeamInvitation'
import getPubSub from '../utils/getPubSub'
import {
  createOrgAdmin,
  getTestDomain,
  getTestEmail,
  HOST,
  PROTOCOL,
  sendIntranet,
  sendPublic,
  signUpWithEmail,
  subscribeToNotifications
} from './common'
import {
  NEW_TEAMMATE_EVENTS,
  newTeamMemberOf,
  tokenFor,
  waitForSubscriptionPayload
} from './notificationFixtures'

const SCIM_URL = `${PROTOCOL}://${HOST}/scim`

function getValue(obj: any, path?: string): string | number | boolean | undefined {
  if (!path) return obj

  return path
    .replace(/\[(\d+)\]/g, '.$1')
    .split('.')
    .reduce((acc, key) => (acc == null ? undefined : acc[key]), obj)
}

function assertionLabel(a: Assertion) {
  const prop = a.property ? `.${a.property}` : ''
  return `[${a.source}${prop} ${a.comparison}${
    a.value != null ? ` ${JSON.stringify(a.value)}` : ''
  }]`
}

function assertRadarV1(step: Step, res: ParsedResponse, variables: Record<string, string>) {
  for (const a of step.assertions ?? []) {
    const actual = getSourceValue(a, res)
    const label = assertionLabel(a)

    const value = interpolate(a.value, variables)

    try {
      switch (a.comparison) {
        case 'equal_number':
          expect(Number(actual)).toBe(Number(value))
          break

        case 'equal':
          expect(actual?.toString()).toEqual(value)
          break

        case 'contains':
        case 'has_value':
          expect(actual).toContain(value)
          break

        case 'not_empty':
          expect(actual).toBeDefined()
          if (typeof actual === 'string' || Array.isArray(actual)) {
            expect(actual.length).toBeGreaterThan(0)
          }
          break

        case 'is_a_number':
          expect(typeof actual).toBe('number')
          break

        case 'is_a_string':
          expect(typeof actual).toBe('string')
          break

        case 'is_true':
          expect(actual).toBe(true)
          break

        case 'is_false':
          expect(actual).toBe(false)
          break

        default:
          throw new Error(`Unsupported comparison: ${a.comparison}`)
      }
    } catch (err) {
      if (!(err instanceof Error)) throw err
      err.message = `${label}, actual: ${actual},\n${JSON.stringify(a)},\n${JSON.stringify(res, undefined, 2)}\n\n${err.message}`
      throw err
    }
  }
}

function getSourceValue(a: Assertion, res: ParsedResponse) {
  switch (a.source) {
    case 'response_status':
      return res.status
    case 'response_json':
      return getValue(res.data, a.property)
    default:
      throw new Error(`Unsupported source: ${a.source}`)
  }
}

type ParsedResponse = {
  status: number
  headers: Record<string, string>
  data: any
}
async function runRadarV1Step(
  step: Step,
  variables: Record<string, string>
): Promise<ParsedResponse> {
  const url = interpolate(step.url, variables) as string
  const headers = interpolateObject(step.headers, variables) as Record<string, string>
  const body = step.body ? (interpolate(step.body, variables) as string) : undefined

  const res = await fetch(url, {
    method: step.method,
    headers,
    body
  })

  const contentType = res.headers.get('content-type') || ''

  let data: any
  if (contentType.includes('application/json') || contentType.includes('application/scim+json')) {
    data = await res.json()
  } else {
    data = await res.text()
  }

  return {
    status: res.status,
    headers: Object.fromEntries(res.headers.entries()),
    data
  }
}

function interpolate(str: Json, variables: Record<string, string>): Json {
  if (typeof str === 'string') {
    return str.replace(/\{\{(\w+)\}\}/g, (_, k) => {
      const replacement = variables[k]
      if (replacement === undefined) {
        throw new Error(
          `Missing variable ${k},\nvariables: ${JSON.stringify(variables, undefined, 2)}`
        )
      }
      return replacement
    })
  }
  if (Array.isArray(str)) {
    return str.map((s) => interpolate(s, variables))
  }
  if (typeof str === 'object' && str !== null) {
    return interpolateObject(str, variables)
  }
  return str
}

function interpolateObject(
  obj: {[key: string]: Json},
  variables: Record<string, string>
): {[key: string]: Json} {
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, interpolate(v, variables)]))
}

function extractRadarV1(step: Step, res: ParsedResponse, variables: Record<string, string>) {
  for (const v of step.variables ?? []) {
    let value: any

    switch (v.source) {
      case 'response_json':
        value = getValue(res.data, v.property)
        break

      case 'response_status':
        value = res.status
        break

      case 'response_headers': {
        const key = v.property?.toLowerCase()
        if (key) {
          value = res.headers[key]
        }
        break
      }

      default:
        throw new Error(`Unsupported variable source: ${v.source}`)
    }

    if (v.name) {
      console.log(` - Setting variable "${v.name}" to:`, value)
      if (variables[v.name] !== undefined) {
        console.log(`   (overwriting previous value: ${variables[v.name]})`)
      }
      variables[v.name] = value
    }
  }
}

type Assertion = {
  source: string
  property?: string
  comparison: string
  value?: any
}
type Step = {
  step_type: string
  note?: string
  method: string
  url: string
  headers: Record<string, string>
  body?: any
  assertions?: Array<Assertion>
  variables?: Array<{
    source: string
    property?: string
    name?: string
  }>
}

const verifyDomain = async (domain: string, orgId: string) => {
  const samlName = domain.split('.')[0]!
  const verifyDomain = await sendIntranet({
    query: `
      mutation VerifyDomain($slug: ID!, $addDomains: [ID!], $orgId: ID!) {
        verifyDomain(slug: $slug, addDomains: $addDomains, orgId: $orgId) {
          saml {
            id
          }
        }
      }
    `,
    variables: {
      slug: samlName,
      addDomains: [domain],
      orgId
    }
  })

  expect(verifyDomain).toMatchObject({
    data: {
      verifyDomain: {
        saml: {
          id: samlName
        }
      }
    }
  })
  return samlName
}

const enableSCIM = async (samlId: string, cookie: string) => {
  const res = await sendPublic({
    query: `
      mutation UpdateSCIM(
        $samlId: ID!
        $authenticationType: SCIMAuthenticationTypeEnum
      ) {
        updateSCIM(samlId: $samlId, authenticationType: $authenticationType) {
          scimBearerToken
          scimOAuthClientSecret
        }
      }
    `,
    variables: {
      samlId,
      authenticationType: 'bearerToken'
    },
    cookie
  })

  expect(res).toMatchObject({
    data: {
      updateSCIM: {
        scimBearerToken: expect.anything(),
        scimOAuthClientSecret: null
      }
    }
  })

  return res.data.updateSCIM.scimBearerToken
}

describe('Okta SCIM 2.0', () => {
  let bearerToken: string
  const domain = getTestDomain()

  beforeAll(async () => {
    const {orgId, cookie} = await createOrgAdmin(`admin@${domain}`)
    const samlId = await verifyDomain(domain, orgId)
    bearerToken = await enableSCIM(samlId, cookie)
  })

  describe('Okta SCIM 2.0 Runscope test spec', () => {
    const variables: Record<string, string> = {}

    beforeAll(async () => {
      const randomUsername = faker.internet.userName().toLowerCase()
      Object.assign(variables, {
        SCIMBaseURL: SCIM_URL,
        auth: `Bearer ${bearerToken}`,
        UserIdThatDoesNotExist: 'non-existent-user-id-12345',
        InvalidUserEmail: 'invalid-email-format',
        randomUsername,
        randomUsernameCaps: randomUsername.toUpperCase(),
        randomGivenName: faker.name.firstName(),
        randomFamilyName: faker.name.lastName(),
        randomEmail: getTestEmail()
      })
    })

    const spec = JSON.parse(fs.readFileSync('./__tests__/Okta-SCIM-20-SPEC-Test.json', 'utf8'))

    const tests = (spec.steps as Step[]).filter((step: Step) => {
      if (step.step_type === 'request') return true
      if (step.step_type === 'pause') return false
      throw new Error(`Unsupported step_type: ${step.step_type}`)
    })

    // Use test.each to parameterize per step
    test.each(tests.map((step, idx) => [step.note || `Step ${idx}`, step]))(
      '%s',
      async (_name, step) => {
        const res = await runRadarV1Step(step, variables)
        assertRadarV1(step, res, variables)
        extractRadarV1(step, res, variables)
      }
    )
  })

  describe('Soft delete and re-provision user', () => {
    const userName = faker.internet.userName().toLowerCase()
    const givenName = faker.name.firstName()
    const familyName = faker.name.lastName()
    const testEmail = getTestEmail(domain)
    const displayName = faker.name.firstName()
    const externalId = faker.datatype.uuid()

    let id: string
    test('Create User for Disable', async () => {
      const res = await fetch(`${SCIM_URL}/Users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/scim+json; charset=utf-8',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          active: true,
          displayName: displayName,
          externalId,
          emails: [
            {
              type: 'work',
              value: testEmail
            }
          ],
          name: {
            givenName,
            familyName
          },
          schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
          userName: userName
        })
      })
      expect(res.status).toBe(201)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
        id: expect.anything(),
        externalId,
        userName,
        active: true,
        emails: [
          {
            type: 'work',
            value: testEmail
          }
        ],
        displayName,
        name: {
          givenName,
          familyName
        }
      })
      id = data.id
    })

    test('PATCH /Users/{id} - Disable User', async () => {
      const res = await fetch(`${SCIM_URL}/Users/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/scim+json; charset=utf-8',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          Operations: [
            {
              op: 'replace',
              path: 'active',
              value: false
            }
          ],
          schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp']
        })
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
        id,
        active: false
      })
    })

    test('PATCH /Users/{id} - Re-enable User', async () => {
      const res = await fetch(`${SCIM_URL}/Users/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/scim+json; charset=utf-8',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
          Operations: [
            {
              op: 'replace',
              path: 'active',
              value: true
            }
          ]
        })
      })

      expect(res.status).toBe(200)
      const data = await res.json()
      // check it didn't mess with other properties while re-enabling
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
        id,
        externalId,
        active: true,
        emails: [
          {
            type: 'work',
            value: testEmail
          }
        ],
        displayName,
        name: {
          givenName,
          familyName
        }
      })
    })

    const newEmail = getTestEmail(domain)
    const newUserName = faker.internet.userName().toLowerCase()

    test('PUT /Users/{id} - Update User with the latest email and username', async () => {
      const res = await fetch(`${SCIM_URL}/Users/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/scim+json; charset=utf-8',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
          id,
          externalId,
          userName: newUserName,
          active: true,
          emails: [
            {
              value: newEmail,
              type: 'work',
              primary: true
            }
          ],
          locale: 'en-US',
          groups: []
        })
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
        id,
        externalId,
        userName: newUserName,
        active: true,
        emails: [
          {
            type: 'work',
            value: newEmail,
            primary: true
          }
        ]
      })
    })
  })
})

describe('Microsoft Entra SCIM 2.0', () => {
  // see https://learn.microsoft.com/en-us/entra/identity/app-provisioning/use-scim-to-provision-users-and-groups#user-operations

  let bearerToken: string
  const domain = getTestDomain()
  beforeAll(async () => {
    const {orgId, cookie} = await createOrgAdmin(`admin@${domain}`)
    const samlId = await verifyDomain(domain, orgId)
    bearerToken = await enableSCIM(samlId, cookie)
  })

  describe('Create New User', () => {
    const userName = faker.internet.userName().toLowerCase()
    const testEmail = getTestEmail(domain)
    const externalId = faker.datatype.uuid()
    const givenName = faker.name.firstName()
    const familyName = faker.name.lastName()

    let id: string
    test('POST /Users', async () => {
      const res = await fetch(`${SCIM_URL}/Users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          schemas: [
            'urn:ietf:params:scim:schemas:core:2.0:User',
            'urn:ietf:params:scim:schemas:extension:enterprise:2.0:User'
          ],
          externalId,
          userName,
          active: true,
          emails: [
            {
              primary: true,
              type: 'work',
              value: testEmail
            }
          ],
          meta: {
            resourceType: 'User'
          },
          name: {
            formatted: `${givenName} ${familyName}`,
            familyName: familyName,
            givenName: givenName
          },
          roles: []
        })
      })
      expect(res.status).toBe(201)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
        id: expect.anything(),
        externalId,
        userName,
        active: true,
        emails: [
          {
            primary: true,
            type: 'work',
            value: testEmail
          }
        ],
        name: {
          familyName: familyName,
          givenName: givenName
        }
      })
      id = data.id
    })

    test('GET /Users?filter={joiningProperty} eq "value"', async () => {
      const res = await fetch(`${SCIM_URL}/Users?filter=userName eq "${userName}"`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        }
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:api:messages:2.0:ListResponse'],
        totalResults: 1,
        Resources: [
          {
            schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
            id,
            externalId,
            userName,
            active: true,
            emails: [
              {
                primary: true,
                type: 'work',
                value: testEmail
              }
            ],
            name: {
              familyName: familyName,
              givenName: givenName
            }
          }
        ]
      })
    })
    test('GET /Users/{id}', async () => {
      const res = await fetch(`${SCIM_URL}/Users/${id}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        }
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
        id,
        externalId,
        userName,
        active: true,
        emails: [
          {
            primary: true,
            type: 'work',
            value: testEmail
          }
        ],
        name: {
          familyName: familyName,
          givenName: givenName
        }
      })
    })

    test('DELETE /Users/{id}', async () => {
      const res = await fetch(`${SCIM_URL}/Users/${id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        }
      })
      expect(res.status).toBe(204)
    })

    test('GET Deleted User by ID', async () => {
      const res = await fetch(`${SCIM_URL}/Users/${id}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        }
      })
      expect(res.status).toBe(404)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:api:messages:2.0:Error'],
        status: '404',
        detail: expect.anything()
      })
    })
  })

  test('Create Duplicate User', async () => {
    const userName = faker.internet.userName().toLowerCase()
    const testEmail = getTestEmail(domain)

    const post1 = await fetch(`${SCIM_URL}/Users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      },
      body: JSON.stringify({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
        userName,
        active: true,
        emails: [
          {
            primary: true,
            type: 'work',
            value: testEmail
          }
        ]
      })
    })
    expect(post1.status).toBe(201)

    const otherEmail = getTestEmail(domain)
    const post2 = await fetch(`${SCIM_URL}/Users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      },
      body: JSON.stringify({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
        userName,
        active: true,
        emails: [
          {
            primary: true,
            type: 'work',
            value: otherEmail
          }
        ]
      })
    })
    expect(post2.status).toBe(409)
    const post2Data = await post2.json()
    expect(post2Data).toMatchObject({
      schemas: ['urn:ietf:params:scim:api:messages:2.0:Error'],
      status: '409',
      detail: expect.anything()
    })
  })

  test('Get User by query - Zero results', async () => {
    const getByQuery = await fetch(
      `${SCIM_URL}/Users?filter=userName eq "non-existent-user-12345"`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        }
      }
    )
    expect(getByQuery.status).toBe(200)
    const getByQueryData = await getByQuery.json()
    expect(getByQueryData).toMatchObject({
      schemas: ['urn:ietf:params:scim:api:messages:2.0:ListResponse'],
      totalResults: 0,
      Resources: []
    })
  })

  describe('Update User', () => {
    const userName = faker.internet.userName().toLowerCase()
    const testEmail = getTestEmail(domain)
    const givenName = faker.name.firstName()
    const familyName = faker.name.lastName()

    let id: string
    test('Create User for Update', async () => {
      const res = await fetch(`${SCIM_URL}/Users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
          userName,
          active: true,
          emails: [
            {
              primary: true,
              type: 'work',
              value: testEmail
            }
          ]
        })
      })
      expect(res.status).toBe(201)
      const data = await res.json()
      expect(data).toMatchObject({
        id: expect.anything(),
        userName
      })
      id = data.id
    })

    test('PATCH /Users/{id} insert additional non-required attributes', async () => {
      const res = await fetch(`${SCIM_URL}/Users/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
          Operations: [
            {
              op: 'Add',
              value: {
                name: {
                  givenName: givenName,
                  familyName: familyName
                }
              }
            }
          ]
        })
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
        id,
        userName,
        emails: [
          {
            primary: true,
            type: 'work',
            value: testEmail
          }
        ],
        name: {
          givenName,
          familyName
        }
      })
    })

    test('GET Updated User', async () => {
      const res = await fetch(`${SCIM_URL}/Users?filter=userName eq "${userName}"`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        }
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:api:messages:2.0:ListResponse'],
        totalResults: 1,
        Resources: [
          {
            schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
            id,
            userName,
            emails: [
              {
                primary: true,
                type: 'work',
                value: testEmail
              }
            ],
            name: {
              givenName,
              familyName
            }
          }
        ]
      })
    })

    const newEmail = getTestEmail()
    const newFamilyName = faker.name.lastName()
    test('PATCH /Users/{id} Replace multi-valued properties', async () => {
      const res = await fetch(`${SCIM_URL}/Users/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
          Operations: [
            {
              op: 'Replace',
              path: 'emails[type eq "work"].value',
              value: newEmail
            },
            {
              op: 'Replace',
              path: 'name.familyName',
              value: newFamilyName
            }
          ]
        })
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
        id,
        userName,
        emails: [
          {
            primary: true,
            type: 'work',
            value: newEmail
          }
        ],
        name: {
          givenName,
          familyName: newFamilyName
        }
      })
    })
    test('GET Updated User', async () => {
      const res = await fetch(`${SCIM_URL}/Users?filter=userName eq "${userName}"`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        }
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:api:messages:2.0:ListResponse'],
        totalResults: 1,
        Resources: [
          {
            schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
            id,
            userName,
            emails: [
              {
                primary: true,
                type: 'work',
                value: newEmail
              }
            ],
            name: {
              givenName,
              familyName: newFamilyName
            }
          }
        ]
      })
    })

    const newUserName = faker.internet.userName().toLowerCase()
    test('PATCH /Users/{id} Update joining attribute', async () => {
      const res = await fetch(`${SCIM_URL}/Users/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
          Operations: [
            {
              op: 'replace',
              path: 'userName',
              value: newUserName
            }
          ]
        })
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
        id,
        userName: newUserName,
        emails: [
          {
            primary: true,
            type: 'work',
            value: expect.anything()
          }
        ],
        name: {
          givenName,
          familyName: expect.anything()
        }
      })
    })
    test('GET Updated User', async () => {
      const res = await fetch(`${SCIM_URL}/Users?filter=userName eq "${newUserName}"`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        }
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:api:messages:2.0:ListResponse'],
        totalResults: 1,
        Resources: [
          {
            schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
            id,
            userName: newUserName,
            emails: [
              {
                primary: true,
                type: 'work',
                value: expect.anything()
              }
            ],
            name: {
              givenName,
              familyName: expect.anything()
            }
          }
        ]
      })
    })
  })

  describe('Update User with enterprise extension attributes', () => {
    // see https://learn.microsoft.com/en-us/entra/identity/app-provisioning/application-provisioning-config-problem-scim-compatibility
    const userName = faker.internet.userName().toLowerCase()
    const testEmail = getTestEmail(domain)
    const givenName = faker.name.firstName()
    const displayName = `${givenName} ${faker.name.lastName()}`

    let id: string
    test('Create User for Update', async () => {
      const res = await fetch(`${SCIM_URL}/Users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
          userName,
          active: true,
          emails: [
            {
              primary: true,
              type: 'work',
              value: testEmail
            }
          ]
        })
      })
      expect(res.status).toBe(201)
      const data = await res.json()
      id = data.id
    })

    test('PATCH /Users/{id} ignores employeeNumber and applies the other attributes', async () => {
      const res = await fetch(`${SCIM_URL}/Users/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
          Operations: [
            {
              op: 'add',
              value: {
                displayName,
                'name.givenName': givenName,
                'urn:ietf:params:scim:schemas:extension:enterprise:2.0:User:employeeNumber': '1234'
              }
            }
          ]
        })
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
        id,
        userName,
        displayName,
        name: {
          givenName
        }
      })
    })

    test('PATCH /Users/{id} ignores a manager sent as a bare id', async () => {
      const res = await fetch(`${SCIM_URL}/Users/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
          Operations: [
            {
              op: 'Add',
              path: 'urn:ietf:params:scim:schemas:extension:enterprise:2.0:User:manager',
              value: faker.datatype.uuid()
            }
          ]
        })
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
        id,
        userName,
        displayName
      })
    })
  })

  describe('Soft delete and re-provision user', () => {
    const userName = faker.internet.userName().toLowerCase()
    const lastName = faker.name.firstName()
    const testEmail = lastName.toLowerCase() + '@' + domain
    const displayName = faker.name.firstName()

    let id: string
    test('Create User for Disable', async () => {
      const res = await fetch(`${SCIM_URL}/Users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/scim+json; charset=utf-8',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          active: true,
          displayName: displayName,
          emails: [
            {
              type: 'work',
              value: testEmail
            }
          ],
          schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
          userName: userName
        })
      })
      expect(res.status).toBe(201)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
        id: expect.anything(),
        userName,
        active: true,
        emails: [
          {
            type: 'work',
            value: testEmail
          }
        ],
        displayName,
        name: {
          givenName: displayName,
          familyName: lastName
        }
      })
      id = data.id
    })

    test('PATCH /Users/{id} - Disable User', async () => {
      const res = await fetch(`${SCIM_URL}/Users/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/scim+json; charset=utf-8',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          Operations: [
            {
              op: 'replace',
              path: 'active',
              value: false
            }
          ],
          schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp']
        })
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
        id,
        active: false
      })
    })

    test('PATCH /Users/{id} - Re-enable User', async () => {
      const res = await fetch(`${SCIM_URL}/Users/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/scim+json; charset=utf-8',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
          Operations: [
            {
              op: 'replace',
              path: 'emails[type eq "work"].value',
              value: testEmail
            },
            {
              op: 'replace',
              path: 'active',
              value: true
            }
          ]
        })
      })

      expect(res.status).toBe(200)
      const data = await res.json()
      // check it didn't mess with other properties while re-enabling
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
        id,
        active: true,
        emails: [
          {
            type: 'work',
            value: testEmail
          }
        ],
        displayName,
        name: {
          givenName: displayName,
          familyName: lastName
        }
      })
    })
  })
})

test('Invalid endpoint returns 404', async () => {
  const res = await fetch(`${SCIM_URL}/InvalidEndpoint`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/scim+json',
      Authorization: `Bearer invalid-token`
    }
  })
  expect(res.status).toBe(404)
})

describe('Org membership is reflected in SCIM', () => {
  let bearerToken: string
  const domain = getTestDomain()
  let orgId: string

  beforeAll(async () => {
    const admin = await createOrgAdmin(`admin@${domain}`)
    orgId = admin.orgId
    const samlId = await verifyDomain(domain, orgId)
    bearerToken = await enableSCIM(samlId, admin.cookie)
  })

  const patchActive = (userId: string, active: boolean) =>
    fetch(`${SCIM_URL}/Users/${userId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      },
      body: JSON.stringify({
        schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
        Operations: [{op: 'replace', path: 'active', value: active}]
      })
    })

  const addPasswordResetRequest = (email: string) =>
    getKysely()
      .insertInto('PasswordResetRequest')
      .values({ip: '203.0.113.31', email, tokenHash: faker.datatype.uuid()})
      .execute()

  const getPasswordResetValidity = (email: string) =>
    getKysely()
      .selectFrom('PasswordResetRequest')
      .select('isValid')
      .where('email', '=', email)
      .execute()

  test('Managed User in org shows up', async () => {
    const res = await fetch(`${SCIM_URL}/Users?filter=userName eq "admin@${domain}"`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      }
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data).toMatchObject({
      schemas: ['urn:ietf:params:scim:api:messages:2.0:ListResponse'],
      totalResults: 1,
      Resources: [
        {
          schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
          userName: `admin@${domain}`,
          emails: [
            {
              type: 'work',
              value: `admin@${domain}`
            }
          ]
        }
      ]
    })
  })

  test('Managed User outside org shows up', async () => {
    const email = `user@${domain}`
    const {userId} = await signUpWithEmail(email)
    const res = await fetch(`${SCIM_URL}/Users?filter=userName eq "${email}"`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      }
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data).toMatchObject({
      schemas: ['urn:ietf:params:scim:api:messages:2.0:ListResponse'],
      totalResults: 1,
      Resources: [
        {
          schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
          id: userId,
          userName: email,
          active: true,
          emails: [
            {
              type: 'work',
              value: email
            }
          ]
        }
      ]
    })
  })

  test('External user in org shows up', async () => {
    const email = getTestEmail()
    const {userId} = await signUpWithEmail(email)
    const dataLoader = getNewDataLoader('test-loader')
    await adjustUserCount(userId, orgId, InvoiceItemType.ADD_USER, dataLoader)
    const res = await fetch(`${SCIM_URL}/Users?filter=userName eq "${email}"`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      }
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data).toMatchObject({
      schemas: ['urn:ietf:params:scim:api:messages:2.0:ListResponse'],
      totalResults: 1,
      Resources: [
        {
          schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
          id: userId,
          userName: email,
          active: true,
          emails: [
            {
              type: 'work',
              value: email
            }
          ]
        }
      ]
    })
  })

  test('PATCH active=false deletes managed user from org', async () => {
    const email = getTestEmail(domain)
    const {userId} = await signUpWithEmail(email)
    const dataLoader = getNewDataLoader('test-loader')
    await adjustUserCount(userId, orgId, InvoiceItemType.ADD_USER, dataLoader)

    const res = await fetch(`${SCIM_URL}/Users/${userId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      },
      body: JSON.stringify({
        schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
        Operations: [
          {
            op: 'replace',
            path: 'active',
            value: false
          }
        ]
      })
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data).toMatchObject({
      schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
      id: userId,
      userName: email,
      active: false,
      emails: [
        {
          type: 'work',
          value: email
        }
      ]
    })
    dataLoader.get('organizationUsersByUserId').clear(userId)
    const orgUsers = await dataLoader.get('organizationUsersByUserId').load(userId)
    expect(orgUsers).not.toContainEqual(
      expect.objectContaining({
        orgId
      })
    )
    dataLoader.get('users').clear(userId)
    const user = await dataLoader.get('users').load(userId)
    expect(user).toMatchObject({
      id: userId,
      isRemoved: true
    })
  })

  test('PATCH active=true on a removed managed user cancels its password reset links', async () => {
    const email = getTestEmail(domain)
    const {userId} = await signUpWithEmail(email)
    const dataLoader = getNewDataLoader('test-loader')
    await adjustUserCount(userId, orgId, InvoiceItemType.ADD_USER, dataLoader)
    await addPasswordResetRequest(email)
    expect((await patchActive(userId, false)).status).toBe(200)
    await addPasswordResetRequest(email)
    expect((await patchActive(userId, true)).status).toBe(200)
    expect(await getPasswordResetValidity(email)).toEqual([{isValid: false}, {isValid: false}])
    dataLoader.get('users').clear(userId)
    expect(await dataLoader.get('users').load(userId)).toMatchObject({isRemoved: false})
  })

  test('PATCH active=true on an active managed user keeps its password reset link', async () => {
    const email = getTestEmail(domain)
    const {userId} = await signUpWithEmail(email)
    await addPasswordResetRequest(email)
    expect((await patchActive(userId, true)).status).toBe(200)
    expect(await getPasswordResetValidity(email)).toEqual([{isValid: true}])
  })

  test('PATCH active=false invalidates the managed user JWT', async () => {
    const email = getTestEmail(domain)
    const {userId, cookie} = await signUpWithEmail(email)
    const dataLoader = getNewDataLoader('test-loader')
    await adjustUserCount(userId, orgId, InvoiceItemType.ADD_USER, dataLoader)

    await fetch(`${SCIM_URL}/Users/${userId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      },
      body: JSON.stringify({
        schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
        Operations: [
          {
            op: 'replace',
            path: 'active',
            value: false
          }
        ]
      })
    })

    // Old cookie should no longer work for authenticated operations
    const afterResult = await sendPublic({
      query: `query { viewer { id } }`,
      cookie
    })
    expect(afterResult.errors).toBeDefined()
    expect(afterResult.errors[0]?.extensions?.code).toBe('UNAUTHENTICATED')
  })

  test('PATCH active=false removes external user from org', async () => {
    const email = getTestEmail()
    const {userId} = await signUpWithEmail(email)
    const dataLoader = getNewDataLoader('test-loader')
    await adjustUserCount(userId, orgId, InvoiceItemType.ADD_USER, dataLoader)

    const res = await fetch(`${SCIM_URL}/Users/${userId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      },
      body: JSON.stringify({
        schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
        Operations: [
          {
            op: 'replace',
            path: 'active',
            value: false
          }
        ]
      })
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data).toMatchObject({
      schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
      id: userId,
      userName: email,
      active: false,
      emails: [
        {
          type: 'work',
          value: email
        }
      ]
    })
    dataLoader.get('organizationUsersByUserId').clear(userId)
    const orgUsers = await dataLoader.get('organizationUsersByUserId').load(userId)
    expect(orgUsers).not.toContainEqual(
      expect.objectContaining({
        orgId
      })
    )
    dataLoader.get('users').clear(userId)
    const user = await dataLoader.get('users').load(userId)
    expect(user).toMatchObject({
      id: userId,
      isRemoved: false
    })
  })

  test('DELETE hard deletes managed user', async () => {
    const email = getTestEmail(domain)
    const {userId} = await signUpWithEmail(email)

    const res = await fetch(`${SCIM_URL}/Users/${userId}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      }
    })
    expect(res.status).toBe(204)

    const dataLoader = getNewDataLoader('test-loader')
    const deletedUser = await dataLoader.get('users').load(userId)
    expect(deletedUser).toBe(undefined)
  })

  test('DELETE external user just removes from org', async () => {
    const email = getTestEmail()
    const {userId} = await signUpWithEmail(email)
    const dataLoader = getNewDataLoader('test-loader')
    await adjustUserCount(userId, orgId, InvoiceItemType.ADD_USER, dataLoader)

    const res = await fetch(`${SCIM_URL}/Users/${userId}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      }
    })
    expect(res.status).toBe(204)

    dataLoader.get('users').clear(userId)
    const deletedUser = await dataLoader.get('users').load(userId)
    expect(deletedUser).toMatchObject({
      id: userId,
      isRemoved: false,
      email
    })

    dataLoader.get('organizationUsersByUserId').clear(userId)
    const orgUsers = await dataLoader.get('organizationUsersByUserId').load(userId)
    expect(orgUsers).not.toContainEqual(
      expect.objectContaining({
        orgId
      })
    )
  })

  test('PATCH on managed user outside org adds user to org', async () => {
    const email = getTestEmail(domain)
    const {userId} = await signUpWithEmail(email)

    const res = await fetch(`${SCIM_URL}/Users/${userId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      },
      body: JSON.stringify({
        schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
        Operations: [
          {
            op: 'replace',
            path: 'active',
            value: true
          }
        ]
      })
    })
    expect(res.status).toBe(200)

    const dataLoader = getNewDataLoader('test-loader')
    const orgUsers = await dataLoader.get('organizationUsersByUserId').load(userId)
    expect(orgUsers).toContainEqual(
      expect.objectContaining({
        orgId
      })
    )
    dataLoader.get('users').clear(userId)
    const patchedUser = await dataLoader.get('users').load(userId)
    expect(patchedUser).toMatchObject({
      id: userId,
      isRemoved: false,
      email,
      scimId: domain.split('.')[0]!
    })
  })
})

describe('Unrelated users are inaccessible', () => {
  let bearerToken: string
  const domain = getTestDomain()

  let userId: string
  let email: string

  beforeAll(async () => {
    const {orgId, cookie} = await createOrgAdmin(`admin@${domain}`)
    const samlId = await verifyDomain(domain, orgId)
    bearerToken = await enableSCIM(samlId, cookie)

    email = getTestEmail()
    const user = await signUpWithEmail(email)
    userId = user.userId
  })

  test('GET/{id} on unrelated user returns 404', async () => {
    const res = await fetch(`${SCIM_URL}/Users/${userId}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      }
    })
    expect(res.status).toBe(404)
    const data = await res.json()
    expect(data).toMatchObject({
      schemas: ['urn:ietf:params:scim:api:messages:2.0:Error'],
      status: '404',
      detail: expect.anything()
    })
  })

  test('GET search returns []', async () => {
    const res = await fetch(`${SCIM_URL}/Users?filter=userName eq "${email}"`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      }
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data).toMatchObject({
      schemas: ['urn:ietf:params:scim:api:messages:2.0:ListResponse'],
      totalResults: 0,
      Resources: []
    })
  })

  test('PATCH on unrelated user returns 404', async () => {
    const res = await fetch(`${SCIM_URL}/Users/${userId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      },
      body: JSON.stringify({
        schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
        Operations: [
          {
            op: 'replace',
            path: 'active',
            value: true
          }
        ]
      })
    })
    expect(res.status).toBe(404)
  })

  test('PUT on unrelated user returns 404', async () => {
    const res = await fetch(`${SCIM_URL}/Users/${userId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      },
      body: JSON.stringify({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
        id: userId,
        userName: faker.internet.userName().toLowerCase(),
        active: true,
        emails: [
          {
            type: 'work',
            value: getTestEmail()
          }
        ]
      })
    })
    expect(res.status).toBe(404)
  })

  test('DELETE unrelated user returns 404', async () => {
    const email = getTestEmail()
    const {userId} = await signUpWithEmail(email)

    const res = await fetch(`${SCIM_URL}/Users/${userId}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      }
    })
    expect(res.status).toBe(404)

    const dataLoader = getNewDataLoader('test-loader')
    const deletedUser = await dataLoader.get('users').load(userId)
    expect(deletedUser).toMatchObject({
      id: userId,
      isRemoved: false,
      email
    })
  })
})

describe('External Users cannot be modified', () => {
  let bearerToken: string
  const domain = getTestDomain()
  let userId: string
  let email: string

  beforeAll(async () => {
    const {orgId, cookie} = await createOrgAdmin(`admin@${domain}`)
    const samlId = await verifyDomain(domain, orgId)
    bearerToken = await enableSCIM(samlId, cookie)

    email = getTestEmail()
    const user = await signUpWithEmail(email)
    userId = user.userId

    const dataLoader = getNewDataLoader('test-loader')
    await adjustUserCount(userId, orgId, InvoiceItemType.ADD_USER, dataLoader)
  })

  test('PATCH on external user returns 403', async () => {
    const res = await fetch(`${SCIM_URL}/Users/${userId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      },
      body: JSON.stringify({
        schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
        Operations: [
          {
            op: 'Replace',
            path: 'emails[type eq "work"].value',
            value: getTestEmail()
          }
        ]
      })
    })
    expect(res.status).toBe(403)
    const dataLoader = getNewDataLoader('test-loader')
    const user = await dataLoader.get('users').load(userId)
    expect(user).toMatchObject({
      id: userId,
      isRemoved: false,
      email,
      scimId: null
    })
  })

  test('PUT on external user returns 403', async () => {
    const res = await fetch(`${SCIM_URL}/Users/${userId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      },
      body: JSON.stringify({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
        id: userId,
        userName: faker.internet.userName().toLowerCase(),
        active: true,
        emails: [
          {
            type: 'work',
            value: getTestEmail()
          }
        ]
      })
    })
    expect(res.status).toBe(403)
    const dataLoader = getNewDataLoader('test-loader')
    const user = await dataLoader.get('users').load(userId)
    expect(user).toMatchObject({
      id: userId,
      isRemoved: false,
      email,
      scimId: null
    })
  })
})

describe('Provisioned Users with external emails can be managed', () => {
  let bearerToken: string
  const domain = getTestDomain()
  let email: string

  let userId: string

  beforeAll(async () => {
    const {orgId, cookie} = await createOrgAdmin(`admin@${domain}`)
    const samlId = await verifyDomain(domain, orgId)
    bearerToken = await enableSCIM(samlId, cookie)

    email = getTestEmail()
  })

  test('POST new user with external email', async () => {
    const res = await fetch(`${SCIM_URL}/Users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      },
      body: JSON.stringify({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
        userName: email,
        active: true,
        emails: [
          {
            type: 'work',
            value: email
          }
        ]
      })
    })
    expect(res.status).toBe(201)
    const data = await res.json()
    expect(data).toMatchObject({
      schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
      id: expect.anything(),
      userName: email,
      active: true,
      emails: [
        {
          type: 'work',
          value: email
        }
      ]
    })
    userId = data.id

    const dataLoader = getNewDataLoader('test-loader')
    const user = await dataLoader.get('users').load(userId)
    expect(user).toMatchObject({
      id: userId,
      email,
      scimId: domain.split('.')[0]!
    })
  })

  test('PATCH user with external email', async () => {
    const newEmail = getTestEmail()
    const res = await fetch(`${SCIM_URL}/Users/${userId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      },
      body: JSON.stringify({
        schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
        Operations: [
          {
            op: 'Replace',
            path: 'emails[type eq "work"].value',
            value: newEmail
          }
        ]
      })
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data).toMatchObject({
      schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
      id: userId,
      userName: email,
      active: true,
      emails: [
        {
          type: 'work',
          value: newEmail
        }
      ]
    })
    const dataLoader = getNewDataLoader('test-loader')
    const user = await dataLoader.get('users').load(userId)
    expect(user).toMatchObject({
      id: userId,
      email: newEmail
    })
  })

  test('PATCH active=false on user with external email', async () => {
    const res = await fetch(`${SCIM_URL}/Users/${userId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      },
      body: JSON.stringify({
        schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
        Operations: [
          {
            op: 'Replace',
            path: 'active',
            value: false
          }
        ]
      })
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data).toMatchObject({
      schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
      id: userId,
      userName: email,
      active: false,
      emails: [
        {
          type: 'work',
          value: expect.anything()
        }
      ]
    })
    const dataLoader = getNewDataLoader('test-loader')
    const user = await dataLoader.get('users').load(userId)
    expect(user).toMatchObject({
      id: userId,
      isRemoved: true,
      scimId: domain.split('.')[0]!
    })
  })

  test('DELETE user with external email', async () => {
    const res = await fetch(`${SCIM_URL}/Users/${userId}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      }
    })
    expect(res.status).toBe(204)
    const dataLoader = getNewDataLoader('test-loader')
    const deletedUser = await dataLoader.get('users').load(userId)
    expect(deletedUser).toBe(undefined)
  })
})

describe('Managed User can be taken over by SCIM with matched domain', () => {
  // user is first provisioned by company A but domain matches with B, so B can take over
  let bearerTokenA: string
  let bearerTokenB: string
  const domainA = getTestDomain()
  const domainB = getTestDomain()
  let email: string

  let userId: string

  beforeAll(async () => {
    const {orgId: orgIdA, cookie: cookieA} = await createOrgAdmin(`admin@${domainA}`)
    const samlIdA = await verifyDomain(domainA, orgIdA)
    bearerTokenA = await enableSCIM(samlIdA, cookieA)

    const {orgId: orgIdB, cookie: cookieB} = await createOrgAdmin(`admin@${domainB}`)
    const samlIdB = await verifyDomain(domainB, orgIdB)
    bearerTokenB = await enableSCIM(samlIdB, cookieB)

    email = getTestEmail(domainB)
  })

  test('POST new user with domainB email under orgA', async () => {
    const res = await fetch(`${SCIM_URL}/Users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerTokenA}`
      },
      body: JSON.stringify({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
        userName: email,
        active: true,
        emails: [
          {
            type: 'work',
            value: email
          }
        ]
      })
    })
    expect(res.status).toBe(201)
    const data = await res.json()
    expect(data).toMatchObject({
      schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
      id: expect.anything()
    })
    userId = data.id

    const dataLoader = getNewDataLoader('test-loader')
    const user = await dataLoader.get('users').load(userId)
    expect(user).toMatchObject({
      id: userId,
      email,
      scimId: domainA.split('.')[0]!
    })
  })

  test('PATCH from orgB takes over the user', async () => {
    const res = await fetch(`${SCIM_URL}/Users/${userId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerTokenB}`
      },
      body: JSON.stringify({
        schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
        Operations: [
          {
            op: 'Replace',
            path: 'active',
            value: true
          }
        ]
      })
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data).toMatchObject({
      schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
      id: userId,
      userName: email,
      active: true,
      emails: [
        {
          type: 'work',
          value: email
        }
      ]
    })
    const dataLoader = getNewDataLoader('test-loader')
    const user = await dataLoader.get('users').load(userId)
    expect(user).toMatchObject({
      id: userId,
      email,
      scimId: domainB.split('.')[0]!
    })
  })

  test('PATCH from orgA will fail now', async () => {
    const res = await fetch(`${SCIM_URL}/Users/${userId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerTokenA}`
      },
      body: JSON.stringify({
        schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
        Operations: [
          {
            op: 'Replace',
            path: 'emails[type eq "work"].value',
            value: getTestEmail()
          }
        ]
      })
    })
    expect(res.status).toBe(403)
    const dataLoader = getNewDataLoader('test-loader')
    const user = await dataLoader.get('users').load(userId)
    expect(user).toMatchObject({
      id: userId,
      email,
      scimId: domainB.split('.')[0]!
    })
  })
})

describe('Groups', () => {
  let bearerToken: string
  const domain = getTestDomain()

  beforeAll(async () => {
    const {orgId, cookie} = await createOrgAdmin(`admin@${domain}`)
    const samlId = await verifyDomain(domain, orgId)
    bearerToken = await enableSCIM(samlId, cookie)
  })

  describe('Update Group displayName', () => {
    let groupId: string
    const initialDisplayName = faker.internet.userName()
    const updatedDisplayName = faker.internet.userName()

    test('POST new group', async () => {
      const res = await fetch(`${SCIM_URL}/Groups`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
          displayName: initialDisplayName
        })
      })
      expect(res.status).toBe(201)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
        id: expect.anything(),
        displayName: initialDisplayName
      })
      groupId = data.id
    })

    test('PATCH /Groups/{id} Update displayName', async () => {
      const res = await fetch(`${SCIM_URL}/Groups/${groupId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
          Operations: [
            {
              op: 'replace',
              value: {
                displayName: updatedDisplayName
              }
            }
          ]
        })
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
        id: groupId,
        displayName: updatedDisplayName
      })
    })

    test('GET Updated Group', async () => {
      const res = await fetch(`${SCIM_URL}/Groups/${groupId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        }
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
        id: groupId,
        displayName: updatedDisplayName
      })
    })

    test('DELETE Group', async () => {
      const res = await fetch(`${SCIM_URL}/Groups/${groupId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        }
      })
      expect(res.status).toBe(204)
    })
  })

  test('Adding duplicate displayName group should return 409', async () => {
    const displayName = faker.internet.userName()
    const res = await fetch(`${SCIM_URL}/Groups`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      },
      body: JSON.stringify({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
        displayName
      })
    })
    expect(res.status).toBe(201)

    const res2 = await fetch(`${SCIM_URL}/Groups`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      },
      body: JSON.stringify({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
        displayName
      })
    })
    expect(res2.status).toBe(409)
    const data = await res2.json()
    expect(data).toMatchObject({
      schemas: ['urn:ietf:params:scim:api:messages:2.0:Error'],
      status: '409',
      detail: expect.anything()
    })
  })

  describe('Patch Group - Remove Member', () => {
    let groupId: string
    let memberId1: string
    let memberId2: string

    test('Create Group', async () => {
      const displayName = faker.internet.userName()
      const res = await fetch(`${SCIM_URL}/Groups`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
          displayName
        })
      })
      expect(res.status).toBe(201)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
        id: expect.anything(),
        displayName
      })
      groupId = data.id
    })

    test('Create members', async () => {
      const res1 = await fetch(`${SCIM_URL}/Users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
          userName: getTestEmail(),
          active: true,
          emails: [
            {
              type: 'work',
              value: getTestEmail()
            }
          ]
        })
      })
      expect(res1.status).toBe(201)
      const data1 = await res1.json()
      expect(data1).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
        id: expect.anything()
      })
      memberId1 = data1.id

      const res2 = await fetch(`${SCIM_URL}/Users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
          userName: getTestEmail(),
          active: true,
          emails: [
            {
              type: 'work',
              value: getTestEmail()
            }
          ]
        })
      })
      expect(res2.status).toBe(201)
      const data2 = await res2.json()
      expect(data2).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
        id: expect.anything()
      })
      memberId2 = data2.id
    })

    test('Add Members to Group', async () => {
      const memberRes1 = await fetch(`${SCIM_URL}/Groups/${groupId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
          Operations: [
            {
              op: 'replace',
              path: 'members',
              value: [
                {
                  value: memberId1
                },
                {
                  value: memberId2
                }
              ]
            }
          ]
        })
      })
      expect(memberRes1.status).toBe(200)
      const memberData1 = await memberRes1.json()
      expect(memberData1).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
        id: expect.anything(),
        displayName: expect.anything(),
        members: expect.arrayContaining([
          expect.objectContaining({value: memberId1}),
          expect.objectContaining({value: memberId2})
        ])
      })
      expect(memberData1.members).toHaveLength(2)
    })

    test('Get Group with Members', async () => {
      const res = await fetch(`${SCIM_URL}/Groups/${groupId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        }
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
        id: groupId,
        displayName: expect.anything(),
        members: expect.arrayContaining([
          expect.objectContaining({value: memberId1}),
          expect.objectContaining({value: memberId2})
        ])
      })
      expect(data.members).toHaveLength(2)
    })

    test('Remove Member from Group', async () => {
      const res = await fetch(`${SCIM_URL}/Groups/${groupId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
          Operations: [
            {
              op: 'remove',
              path: `members[value eq "${memberId1}"]`
            }
          ]
        })
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
        id: groupId,
        displayName: expect.anything(),
        members: [
          {
            value: memberId2
          }
        ]
      })
    })
  })

  describe('Empty teams are archived', () => {
    const userEmail = getTestEmail(domain)
    let userId: string
    let groupId: string

    beforeAll(async () => {
      const user = await signUpWithEmail(userEmail)
      userId = user.userId
    })

    test('Create User and Group', async () => {
      const displayName = faker.internet.userName()
      const res = await fetch(`${SCIM_URL}/Groups`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
          displayName,
          members: [
            {
              value: userId
            }
          ]
        })
      })
      expect(res.status).toBe(201)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
        id: expect.anything(),
        displayName,
        members: [
          {
            value: userId
          }
        ]
      })
      groupId = data.id
    })

    test('Remove user from group', async () => {
      const res = await fetch(`${SCIM_URL}/Groups/${groupId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
          Operations: [
            {
              op: 'remove',
              path: `members[value eq "${userId}"]`
            }
          ]
        })
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
        id: groupId,
        displayName: expect.anything(),
        members: []
      })
    })

    test('Get Group still returns empty group', async () => {
      const res = await fetch(`${SCIM_URL}/Groups/${groupId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        }
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
        id: groupId,
        displayName: expect.anything(),
        members: []
      })
    })

    test('Group is archived in database', async () => {
      const dataLoader = getNewDataLoader('test-loader')
      const group = await dataLoader.get('teams').load(groupId)
      expect(group).toMatchObject({
        id: groupId,
        isArchived: true
      })
    })
  })

  describe('First group member will be lead', () => {
    const displayName = faker.internet.userName()
    let groupId: string

    test('Create group with one member', async () => {
      const userEmail = getTestEmail(domain)
      const user = await signUpWithEmail(userEmail)
      const userId = user.userId

      const res = await fetch(`${SCIM_URL}/Groups`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
          displayName,
          members: [
            {
              value: userId
            }
          ]
        })
      })
      expect(res.status).toBe(201)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
        id: expect.anything(),
        displayName,
        members: [
          {
            value: userId
          }
        ]
      })
      groupId = data.id

      const dataLoader = getNewDataLoader('test-loader')
      const group = await dataLoader.get('teamMembersByTeamId').load(groupId)
      expect(group).toContainEqual(
        expect.objectContaining({
          userId,
          isLead: true
        })
      )

      const team = await dataLoader.get('teams').load(groupId)
      expect(team).toMatchObject({
        id: groupId,
        isArchived: false,
        scimCreated: true
      })
    })

    test('Remove all members', async () => {
      const res = await fetch(`${SCIM_URL}/Groups/${groupId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
          id: groupId,
          displayName,
          members: []
        })
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
        id: groupId,
        displayName,
        members: []
      })

      const dataLoader = getNewDataLoader('test-loader')
      const teamMembers = await dataLoader.get('teamMembersByTeamId').load(groupId)
      expect(teamMembers).toMatchObject([])

      const team = await dataLoader.get('teams').load(groupId)
      expect(team).toMatchObject({
        id: groupId,
        isArchived: true,
        scimCreated: true
      })
    })

    test('Add new member and check if they are lead', async () => {
      const userEmail = getTestEmail(domain)
      const user = await signUpWithEmail(userEmail)
      const userId = user.userId

      const res = await fetch(`${SCIM_URL}/Groups/${groupId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify({
          schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
          Operations: [
            {
              op: 'replace',
              path: 'members',
              value: [
                {
                  value: userId
                }
              ]
            }
          ]
        })
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data).toMatchObject({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
        id: groupId,
        displayName,
        members: [
          {
            value: userId
          }
        ]
      })

      const dataLoader = getNewDataLoader('test-loader')
      const group = await dataLoader.get('teamMembersByTeamId').load(groupId)
      expect(group).toContainEqual(
        expect.objectContaining({
          userId,
          isLead: true
        })
      )

      const team = await dataLoader.get('teams').load(groupId)
      expect(team).toMatchObject({
        id: groupId,
        isArchived: false,
        scimCreated: true
      })
    })
  })

  test('Replacing every member keeps the team and makes a new member the team lead', async () => {
    const [firstUser, secondUser, newUser] = await Promise.all(
      Array.from({length: 3}, () => signUpWithEmail(getTestEmail(domain)))
    )
    const createRes = await fetch(`${SCIM_URL}/Groups`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      },
      body: JSON.stringify({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
        displayName: faker.internet.userName(),
        members: [{value: firstUser!.userId}, {value: secondUser!.userId}]
      })
    })
    expect(createRes.status).toBe(201)
    const groupId = (await createRes.json()).id

    const res = await fetch(`${SCIM_URL}/Groups/${groupId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      },
      body: JSON.stringify({
        schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
        Operations: [{op: 'replace', path: 'members', value: [{value: newUser!.userId}]}]
      })
    })
    expect(res.status).toBe(200)

    const dataLoader = getNewDataLoader('test-loader')
    const teamMembers = await dataLoader.get('teamMembersByTeamId').load(groupId)
    expect(teamMembers).toEqual([expect.objectContaining({userId: newUser!.userId, isLead: true})])
    const team = await dataLoader.get('teams').load(groupId)
    expect(team).toMatchObject({id: groupId, isArchived: false})
  })

  describe('Groups at the member limit', () => {
    let groupId: string
    let memberIds: string[]

    const scimFetch = (path: string, method: string, body: object) =>
      fetch(`${SCIM_URL}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/scim+json',
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify(body)
      })

    const addMembers = (userIds: string[]) =>
      scimFetch(`/Groups/${groupId}`, 'PATCH', {
        schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
        Operations: [{op: 'add', path: 'members', value: userIds.map((value) => ({value}))}]
      })

    test('Create group and 100 users', async () => {
      const groupRes = await scimFetch('/Groups', 'POST', {
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
        displayName: faker.internet.userName()
      })
      expect(groupRes.status).toBe(201)
      groupId = (await groupRes.json()).id

      memberIds = await Promise.all(
        Array.from({length: 100}, async () => {
          const email = getTestEmail()
          const res = await scimFetch('/Users', 'POST', {
            schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
            userName: email,
            active: true,
            emails: [{type: 'work', value: email}]
          })
          expect(res.status).toBe(201)
          return (await res.json()).id as string
        })
      )
    }, 60_000)

    test('A group can have 100 members', async () => {
      const res = await addMembers(memberIds)
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data.members).toHaveLength(100)
    }, 60_000)

    test('Adding a member to a group of 100 gets a 400 that says why', async () => {
      const res = await addMembers(['sso|not-a-user'])
      expect(res.status).toBe(400)
      expect(await res.json()).toMatchObject({
        scimType: 'invalidValue',
        detail: expect.stringContaining('Too many members')
      })
    })

    test('A group that members joined in Parabol past the limit can still lose members, but not grow', async () => {
      const joinedInParabolIds = await Promise.all(
        Array.from({length: 2}, async () => {
          const email = getTestEmail()
          const res = await scimFetch('/Users', 'POST', {
            schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
            userName: email,
            active: true,
            emails: [{type: 'work', value: email}]
          })
          expect(res.status).toBe(201)
          return (await res.json()).id as string
        })
      )
      const dataLoader = getNewDataLoader('test-loader')
      const team = await dataLoader.get('teams').loadNonNull(groupId)
      for (const userId of joinedInParabolIds) {
        await acceptTeamInvitation(team, userId, dataLoader)
      }
      dataLoader.dispose()

      const growRes = await addMembers(['sso|not-a-user'])
      expect(growRes.status).toBe(400)

      const removeRes = await scimFetch(`/Groups/${groupId}`, 'PATCH', {
        schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
        Operations: [{op: 'remove', path: `members[value eq "${memberIds[0]}"]`}]
      })
      expect(removeRes.status).toBe(200)
      expect((await removeRes.json()).members).toHaveLength(101)
    }, 60_000)
  })
})

describe('Pagination', () => {
  let bearerToken: string
  const domain = getTestDomain()
  const PAGE_SIZE = 10

  beforeAll(async () => {
    const {orgId, cookie} = await createOrgAdmin(`admin@${domain}`)
    const samlId = await verifyDomain(domain, orgId)
    bearerToken = await enableSCIM(samlId, cookie)
  })

  describe('User Pagination', () => {
    const TOTAL_USERS = 13
    const createdUserIds: string[] = []

    beforeAll(async () => {
      // admin is 0
      for (let i = 1; i < TOTAL_USERS; i++) {
        const res = await fetch(`${SCIM_URL}/Users`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/scim+json',
            Authorization: `Bearer ${bearerToken}`
          },
          body: JSON.stringify({
            schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
            userName: `paguser${i}${faker.internet.userName().toLowerCase()}`,
            active: true,
            emails: [
              {
                primary: true,
                type: 'work',
                value: `paguser${i}${faker.internet.userName().toLowerCase()}@${domain}`
              }
            ]
          })
        })
        const data = await res.json()
        createdUserIds.push(data.id)
      }
    })

    test('GET /Users - returns all users with correct totalResults', async () => {
      const res = await fetch(`${SCIM_URL}/Users`, {
        method: 'GET',
        headers: {Authorization: `Bearer ${bearerToken}`}
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data.schemas).toContain('urn:ietf:params:scim:api:messages:2.0:ListResponse')
      expect(data.totalResults).toBe(TOTAL_USERS)
      expect(data.itemsPerPage).toBe(TOTAL_USERS)
      expect(data.Resources).toHaveLength(TOTAL_USERS)
    })

    test('GET /Users?count=10&startIndex=1 - first page returns 10 users with correct totalResults', async () => {
      const res = await fetch(`${SCIM_URL}/Users?count=${PAGE_SIZE}&startIndex=1`, {
        method: 'GET',
        headers: {Authorization: `Bearer ${bearerToken}`}
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data.schemas).toContain('urn:ietf:params:scim:api:messages:2.0:ListResponse')
      expect(data.totalResults).toBe(TOTAL_USERS)
      expect(data.itemsPerPage).toBe(PAGE_SIZE)
      expect(data.Resources).toHaveLength(PAGE_SIZE)
    })

    test('GET /Users - users are ordered by creation time across pages', async () => {
      const page1Res = await fetch(`${SCIM_URL}/Users?count=${PAGE_SIZE}&startIndex=1`, {
        method: 'GET',
        headers: {Authorization: `Bearer ${bearerToken}`}
      })
      const page2Res = await fetch(
        `${SCIM_URL}/Users?count=${PAGE_SIZE}&startIndex=${PAGE_SIZE + 1}`,
        {
          method: 'GET',
          headers: {Authorization: `Bearer ${bearerToken}`}
        }
      )

      expect(page1Res.status).toBe(200)
      expect(page2Res.status).toBe(200)

      const page1 = await page1Res.json()
      const page2 = await page2Res.json()

      expect(page1.totalResults).toBe(TOTAL_USERS)
      expect(page2.totalResults).toBe(TOTAL_USERS)
      expect(page1.itemsPerPage).toBe(PAGE_SIZE)
      expect(page2.itemsPerPage).toBe(TOTAL_USERS - PAGE_SIZE)
      expect(page1.Resources).toHaveLength(PAGE_SIZE)
      expect(page2.Resources).toHaveLength(TOTAL_USERS - PAGE_SIZE)

      // No overlap between pages
      const page1Ids = page1.Resources.map((u: any) => u.id) as string[]
      const page2Ids = page2.Resources.map((u: any) => u.id) as string[]
      const overlap = page1Ids.filter((id) => page2Ids.includes(id))
      expect(overlap).toHaveLength(0)

      // Together they cover all users
      expect([...page1Ids, ...page2Ids]).toHaveLength(TOTAL_USERS)

      // The last 3 users created (in creation order) appear as the last page
      expect(page2Ids).toEqual(createdUserIds.slice(-(TOTAL_USERS - PAGE_SIZE)))
    })

    test('GET /Users?count=10&startIndex=100 - startIndex beyond total returns empty Resources', async () => {
      const res = await fetch(`${SCIM_URL}/Users?count=${PAGE_SIZE}&startIndex=100`, {
        method: 'GET',
        headers: {Authorization: `Bearer ${bearerToken}`}
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data.totalResults).toBe(TOTAL_USERS)
      expect(data.itemsPerPage).toBe(0)
      expect((data.Resources ?? []).filter(Boolean)).toHaveLength(0)
    })
  })

  describe('Group Pagination', () => {
    const TOTAL_GROUPS = 13
    const createdGroupIds: string[] = []

    beforeAll(async () => {
      // starter group is 0
      for (let i = 1; i < TOTAL_GROUPS; i++) {
        const res = await fetch(`${SCIM_URL}/Groups`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/scim+json',
            Authorization: `Bearer ${bearerToken}`
          },
          body: JSON.stringify({
            schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
            displayName: `paggroup-${i}-${faker.internet.userName()}`
          })
        })
        const data = await res.json()
        createdGroupIds.push(data.id)
      }
    })

    test('GET /Groups - returns all groups with correct totalResults', async () => {
      const res = await fetch(`${SCIM_URL}/Groups`, {
        method: 'GET',
        headers: {Authorization: `Bearer ${bearerToken}`}
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data.schemas).toContain('urn:ietf:params:scim:api:messages:2.0:ListResponse')
      expect(data.totalResults).toBe(TOTAL_GROUPS)
      expect(data.itemsPerPage).toBe(TOTAL_GROUPS)
      expect(data.Resources).toHaveLength(TOTAL_GROUPS)
    })

    test('GET /Groups?count=10&startIndex=1 - first page returns 10 groups with correct totalResults', async () => {
      const res = await fetch(`${SCIM_URL}/Groups?count=${PAGE_SIZE}&startIndex=1`, {
        method: 'GET',
        headers: {Authorization: `Bearer ${bearerToken}`}
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data.schemas).toContain('urn:ietf:params:scim:api:messages:2.0:ListResponse')
      expect(data.totalResults).toBe(TOTAL_GROUPS)
      expect(data.itemsPerPage).toBe(PAGE_SIZE)
      expect(data.Resources).toHaveLength(PAGE_SIZE)
    })

    test('GET /Groups - groups are ordered by creation time across pages', async () => {
      const page1Res = await fetch(`${SCIM_URL}/Groups?count=${PAGE_SIZE}&startIndex=1`, {
        method: 'GET',
        headers: {Authorization: `Bearer ${bearerToken}`}
      })
      const page2Res = await fetch(
        `${SCIM_URL}/Groups?count=${PAGE_SIZE}&startIndex=${PAGE_SIZE + 1}`,
        {
          method: 'GET',
          headers: {Authorization: `Bearer ${bearerToken}`}
        }
      )

      expect(page1Res.status).toBe(200)
      expect(page2Res.status).toBe(200)

      const page1 = await page1Res.json()
      const page2 = await page2Res.json()

      expect(page1.totalResults).toBe(TOTAL_GROUPS)
      expect(page2.totalResults).toBe(TOTAL_GROUPS)
      expect(page1.itemsPerPage).toBe(PAGE_SIZE)
      expect(page2.itemsPerPage).toBe(TOTAL_GROUPS - PAGE_SIZE)
      expect(page1.Resources).toHaveLength(PAGE_SIZE)
      expect(page2.Resources).toHaveLength(TOTAL_GROUPS - PAGE_SIZE)

      // No overlap between pages
      const page1Ids = page1.Resources.map((g: any) => g.id) as string[]
      const page2Ids = page2.Resources.map((g: any) => g.id) as string[]
      const overlap = page1Ids.filter((id) => page2Ids.includes(id))
      expect(overlap).toHaveLength(0)

      // Together they cover all groups
      expect([...page1Ids, ...page2Ids]).toHaveLength(TOTAL_GROUPS)

      // The last 2 groups created (in creation order) appear as the last page
      expect(page2Ids).toEqual(createdGroupIds.slice(-(TOTAL_GROUPS - PAGE_SIZE)))
    })

    test('GET /Groups?count=10&startIndex=100 - startIndex beyond total returns empty Resources', async () => {
      const res = await fetch(`${SCIM_URL}/Groups?count=${PAGE_SIZE}&startIndex=100`, {
        method: 'GET',
        headers: {Authorization: `Bearer ${bearerToken}`}
      })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data.totalResults).toBe(TOTAL_GROUPS)
      expect(data.itemsPerPage).toBe(0)
      expect((data.Resources ?? []).filter(Boolean)).toHaveLength(0)
    })
  })
})

describe('SCIM OAuth Client Credentials authentication', () => {
  const OAUTH_TOKEN_URL = `${PROTOCOL}://${HOST}/oauth/token`

  const enableSCIMOAuth = async (samlId: string, cookie: string) => {
    const res = await sendPublic({
      query: `
        mutation UpdateSCIM(
          $samlId: ID!
          $authenticationType: SCIMAuthenticationTypeEnum
        ) {
          updateSCIM(samlId: $samlId, authenticationType: $authenticationType) {
            scimOAuthClientId
            scimOAuthClientSecret
          }
        }
      `,
      variables: {
        samlId,
        authenticationType: 'oauthClientCredentials'
      },
      cookie
    })

    expect(res).toMatchObject({
      data: {
        updateSCIM: {
          scimOAuthClientId: expect.any(String),
          scimOAuthClientSecret: expect.any(String)
        }
      }
    })

    return res.data.updateSCIM as {scimOAuthClientId: string; scimOAuthClientSecret: string}
  }

  const getAccessToken = async (clientId: string, clientSecret: string) => {
    const res = await fetch(OAUTH_TOKEN_URL, {
      method: 'POST',
      headers: {'Content-Type': 'application/x-www-form-urlencoded'},
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: clientId,
        client_secret: clientSecret
      }).toString()
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data).toMatchObject({
      access_token: expect.any(String),
      token_type: 'Bearer'
    })
    return data.access_token as string
  }

  test('can obtain access token and use it for SCIM requests', async () => {
    const domain = getTestDomain()
    const {orgId, cookie} = await createOrgAdmin(`admin@${domain}`)
    const samlId = await verifyDomain(domain, orgId)
    const {scimOAuthClientId, scimOAuthClientSecret} = await enableSCIMOAuth(samlId, cookie)

    const accessToken = await getAccessToken(scimOAuthClientId, scimOAuthClientSecret)

    const res = await fetch(`${SCIM_URL}/Users`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${accessToken}`
      }
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data).toMatchObject({
      schemas: ['urn:ietf:params:scim:api:messages:2.0:ListResponse']
    })
  })

  test('invalid client_id returns 401', async () => {
    const res = await fetch(OAUTH_TOKEN_URL, {
      method: 'POST',
      headers: {'Content-Type': 'application/x-www-form-urlencoded'},
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: 'prbl-scim-cid-invalid',
        client_secret: 'wrong-secret'
      }).toString()
    })
    expect(res.status).toBe(401)
    const data = await res.json()
    expect(data).toMatchObject({error: 'invalid_client'})
  })

  test('wrong client_secret returns 401', async () => {
    const domain = getTestDomain()
    const {orgId, cookie} = await createOrgAdmin(`admin@${domain}`)
    const samlId = await verifyDomain(domain, orgId)
    const {scimOAuthClientId} = await enableSCIMOAuth(samlId, cookie)

    const res = await fetch(OAUTH_TOKEN_URL, {
      method: 'POST',
      headers: {'Content-Type': 'application/x-www-form-urlencoded'},
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: scimOAuthClientId,
        client_secret: 'wrong-secret'
      }).toString()
    })
    expect(res.status).toBe(401)
    const data = await res.json()
    expect(data).toMatchObject({error: 'invalid_client'})
  })
})

describe('SCIM Bearer Token authentication', () => {
  test('Refreshing creates a new token', async () => {
    const domain = getTestDomain()
    const {orgId, cookie} = await createOrgAdmin(`admin@${domain}`)
    const samlId = await verifyDomain(domain, orgId)
    const bearerToken = await enableSCIM(samlId, cookie)
    const refreshedBearerToken = await enableSCIM(samlId, cookie)
    expect(refreshedBearerToken).not.toBe(bearerToken)

    const res = await fetch(`${SCIM_URL}/Users`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${refreshedBearerToken}`
      }
    })
    expect(res.status).toBe(200)
  })

  test('Refreshing invalidates the old one', async () => {
    const domain = getTestDomain()
    const {orgId, cookie} = await createOrgAdmin(`admin@${domain}`)
    const samlId = await verifyDomain(domain, orgId)
    const oldBearerToken = await enableSCIM(samlId, cookie)
    await enableSCIM(samlId, cookie)

    const res = await fetch(`${SCIM_URL}/Users`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${oldBearerToken}`
      }
    })
    expect(res.status).toBe(401)
  })
})

describe('SCIM changes send each person whose teams changed a new session token and unread count', () => {
  const TOKEN_WAIT_MS = 3000
  const TEST_TIMEOUT_MS = 20_000
  const GROUP_SCHEMA = 'urn:ietf:params:scim:schemas:core:2.0:Group'
  const PATCH_SCHEMA = 'urn:ietf:params:scim:api:messages:2.0:PatchOp'
  let bearerToken: string
  let orgId: string
  const domain = getTestDomain()

  beforeAll(async () => {
    const admin = await createOrgAdmin(`admin@${domain}`)
    orgId = admin.orgId
    const samlId = await verifyDomain(domain, orgId)
    bearerToken = await enableSCIM(samlId, admin.cookie)
  })

  afterAll(async () => {
    const {publisher, subscriber} = getPubSub()
    await Promise.all([publisher.quit(), subscriber.quit()])
  })

  const sendSCIM = (path: string, method: string, body?: object) =>
    fetch(`${SCIM_URL}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/scim+json',
        Authorization: `Bearer ${bearerToken}`
      },
      body: body ? JSON.stringify(body) : undefined
    })

  const createGroup = async (memberIds: string[]) => {
    const res = await sendSCIM('/Groups', 'POST', {
      schemas: [GROUP_SCHEMA],
      displayName: faker.internet.userName(),
      members: memberIds.map((value) => ({value}))
    })
    expect(res.status).toBe(201)
    const {id} = await res.json()
    return id as string
  }

  const addMember = async (groupId: string, userId: string) => {
    const res = await sendSCIM(`/Groups/${groupId}`, 'PATCH', {
      schemas: [PATCH_SCHEMA],
      Operations: [{op: 'add', path: 'members', value: [{value: userId}]}]
    })
    expect(res.status).toBe(200)
  }

  const removeMember = async (groupId: string, userId: string) => {
    const res = await sendSCIM(`/Groups/${groupId}`, 'PATCH', {
      schemas: [PATCH_SCHEMA],
      Operations: [{op: 'remove', path: `members[value eq "${userId}"]`}]
    })
    expect(res.status).toBe(200)
  }

  const signUpManagedUser = async () => (await signUpWithEmail(getTestEmail(domain))).userId

  const signUpExternalOrgUser = async () => {
    const {userId} = await signUpWithEmail(getTestEmail())
    await adjustUserCount(userId, orgId, InvoiceItemType.ADD_USER, getNewDataLoader('test-loader'))
    return userId
  }

  type PayloadSentToUser = {tms?: string[]; userId?: string}

  const getPayloadSentTo = async (
    userId: string,
    payloadName: 'AuthTokenPayload' | 'SetNotificationStatusPayload',
    change: () => Promise<unknown>
  ) => {
    const subscription = await getPubSub().subscribe([
      `${SubscriptionChannel.NOTIFICATION}.${userId}`
    ])
    let timeoutId: ReturnType<typeof setTimeout> | undefined
    const readPayload = async (): Promise<PayloadSentToUser | null> => {
      const {value, done} = await subscription.next()
      if (done) return null
      const subscriptionPayload = value.rootValue.notificationSubscription
      return subscriptionPayload.fieldName === payloadName
        ? subscriptionPayload[payloadName]
        : readPayload()
    }
    try {
      await change()
      const timeout = new Promise<null>((resolve) => {
        timeoutId = setTimeout(resolve, TOKEN_WAIT_MS, null)
      })
      return await Promise.race([readPayload(), timeout])
    } finally {
      clearTimeout(timeoutId)
      await subscription.return()
    }
  }

  const getTeamIdsSentTo = async (userId: string, change: () => Promise<unknown>) => {
    const authTokenPayload = await getPayloadSentTo(userId, 'AuthTokenPayload', change)
    return authTokenPayload?.tms ?? null
  }

  test(
    'Adding a member to a group sends them a token with the team',
    async () => {
      const [leadId, memberId] = await Promise.all([signUpManagedUser(), signUpManagedUser()])
      const groupId = await createGroup([leadId])

      const teamIds = await getTeamIdsSentTo(memberId, () => addMember(groupId, memberId))

      expect(teamIds).toContain(groupId)
    },
    TEST_TIMEOUT_MS
  )

  test(
    'The first member of an empty group gets a token with the team',
    async () => {
      const memberId = await signUpManagedUser()
      const groupId = await createGroup([])

      const teamIds = await getTeamIdsSentTo(memberId, () => addMember(groupId, memberId))

      expect(teamIds).toContain(groupId)
    },
    TEST_TIMEOUT_MS
  )

  test(
    'Creating a group sends its lead a token with the team',
    async () => {
      const leadId = await signUpManagedUser()
      let groupId = ''

      const teamIds = await getTeamIdsSentTo(leadId, async () => {
        groupId = await createGroup([leadId])
      })

      expect(teamIds).toContain(groupId)
    },
    TEST_TIMEOUT_MS
  )

  test(
    'Adding a member to a group adds them to their teammates’ pages without announcing them',
    async () => {
      // the lead is on the org, as a user the IdP provisioned is, so they may see whether the member is online
      const [leadId, memberId] = await Promise.all([signUpExternalOrgUser(), signUpManagedUser()])
      const groupId = await createGroup([leadId])
      const teammateSocket = await subscribeToNotifications(
        await tokenFor(leadId),
        NEW_TEAMMATE_EVENTS
      )

      await addMember(groupId, memberId)

      expect(
        await waitForSubscriptionPayload(
          teammateSocket.waitFor,
          'teamSubscription',
          'AcceptTeamInvitationPayload'
        )
      ).toEqual({teamMember: newTeamMemberOf(groupId, memberId), team: null})
      teammateSocket.socket.close()
    },
    TEST_TIMEOUT_MS
  )

  test(
    'Removing a member from a group sends them a token without the team',
    async () => {
      const [leadId, memberId] = await Promise.all([signUpManagedUser(), signUpManagedUser()])
      const groupId = await createGroup([leadId, memberId])

      const teamIds = await getTeamIdsSentTo(memberId, () => removeMember(groupId, memberId))

      expect(teamIds).not.toBeNull()
      expect(teamIds).not.toContain(groupId)
    },
    TEST_TIMEOUT_MS
  )

  test(
    'Deleting a group sends its members a token without the team',
    async () => {
      const [leadId, memberId] = await Promise.all([signUpManagedUser(), signUpManagedUser()])
      const groupId = await createGroup([leadId, memberId])

      const teamIds = await getTeamIdsSentTo(memberId, async () => {
        const res = await sendSCIM(`/Groups/${groupId}`, 'DELETE')
        expect(res.status).toBe(204)
      })

      expect(teamIds).not.toBeNull()
      expect(teamIds).not.toContain(groupId)
    },
    TEST_TIMEOUT_MS
  )

  test(
    'Deleting an external user sends them a token without the org’s teams',
    async () => {
      const [leadId, externalUserId] = await Promise.all([
        signUpManagedUser(),
        signUpExternalOrgUser()
      ])
      const groupId = await createGroup([leadId, externalUserId])

      const teamIds = await getTeamIdsSentTo(externalUserId, async () => {
        const res = await sendSCIM(`/Users/${externalUserId}`, 'DELETE')
        expect(res.status).toBe(204)
      })

      expect(teamIds).not.toBeNull()
      expect(teamIds).not.toContain(groupId)
    },
    TEST_TIMEOUT_MS
  )

  test(
    'Deactivating an external user sends them a token without the org’s teams',
    async () => {
      const [leadId, externalUserId] = await Promise.all([
        signUpManagedUser(),
        signUpExternalOrgUser()
      ])
      const groupId = await createGroup([leadId, externalUserId])

      const teamIds = await getTeamIdsSentTo(externalUserId, async () => {
        const res = await sendSCIM(`/Users/${externalUserId}`, 'PATCH', {
          schemas: [PATCH_SCHEMA],
          Operations: [{op: 'replace', path: 'active', value: false}]
        })
        expect(res.status).toBe(200)
      })

      expect(teamIds).not.toBeNull()
      expect(teamIds).not.toContain(groupId)
    },
    TEST_TIMEOUT_MS
  )

  test(
    'Adding a member to a group sends them their unread count',
    async () => {
      const [leadId, memberId] = await Promise.all([signUpManagedUser(), signUpManagedUser()])
      const groupId = await createGroup([leadId])

      const unreadCountPayload = await getPayloadSentTo(
        memberId,
        'SetNotificationStatusPayload',
        () => addMember(groupId, memberId)
      )

      expect(unreadCountPayload).toMatchObject({userId: memberId})
    },
    TEST_TIMEOUT_MS
  )

  test(
    'Removing a member from a group sends them their unread count',
    async () => {
      const [leadId, memberId] = await Promise.all([signUpManagedUser(), signUpManagedUser()])
      const groupId = await createGroup([leadId, memberId])

      const unreadCountPayload = await getPayloadSentTo(
        memberId,
        'SetNotificationStatusPayload',
        () => removeMember(groupId, memberId)
      )

      expect(unreadCountPayload).toMatchObject({userId: memberId})
    },
    TEST_TIMEOUT_MS
  )
})
