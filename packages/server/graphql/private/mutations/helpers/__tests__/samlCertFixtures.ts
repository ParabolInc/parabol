export const CERT_BODY_EXPIRED_2020 =
  'MIIBkTCCATegAwIBAgIUN2QPOlVFCRlb6PhGME0HC7iMc3swCgYIKoZIzj0EAwIwHjEcMBoGA1UEAwwTZXhwaXJlZC5leGFtcGxlLmNvbTAeFw0xOTAxMDEwMDAwMDBaFw0yMDAxMDEwMDAwMDBaMB4xHDAaBgNVBAMME2V4cGlyZWQuZXhhbXBsZS5jb20wWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAARfxP+1CnWrniahNrQ4gjtuRBp70UhEEfEx7Zz/P9XYj7U0Z9JH5NY7fZsftHEjAf11oXlWH4a8xoC+nA7/G5O9o1MwUTAdBgNVHQ4EFgQUtp2dr0iXDPfQQ4GDxdqjo3wFJrgwHwYDVR0jBBgwFoAUtp2dr0iXDPfQQ4GDxdqjo3wFJrgwDwYDVR0TAQH/BAUwAwEB/zAKBggqhkjOPQQDAgNIADBFAiEAiEECP2EgfNIK/RVOoBLjVhlxZY2+vhDzDk5LPeoof6wCICiGS8KqcqB2Q2sPtzAksnOgMrYxOWj99MjMCiL81SSC'

export const CERT_BODY_EXPIRING_2126 =
  'MIIBjDCCATGgAwIBAgIUTC3VhY8ZsnMe086IaYAbCAnxzpowCgYIKoZIzj0EAwIwGjEYMBYGA1UEAwwPaWRwLmV4YW1wbGUuY29tMCAXDTI2MDEwMTAwMDAwMFoYDzIxMjYwMTAxMDAwMDAwWjAaMRgwFgYDVQQDDA9pZHAuZXhhbXBsZS5jb20wWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAAQzNBzJAP3RKRS+RxPQevn2th5lUqegEnfpdexeZanYjo6pnrUmguBuxPjkEcZikN3nhnPOXnILBe5/HAH50Xnlo1MwUTAdBgNVHQ4EFgQUlNuRmPf426KcwHBGfYiX2tDuzkUwHwYDVR0jBBgwFoAUlNuRmPf426KcwHBGfYiX2tDuzkUwDwYDVR0TAQH/BAUwAwEB/zAKBggqhkjOPQQDAgNJADBGAiEA8Gf9rrO6Y3e/SM1DrSfVj/lgkvsTG5GrYq0kdsTOUTICIQDvBMZHSnPgSXc7Ry5qB8Epn7ekSWN5Ly0I6fjxgjwVqw=='

interface KeyDescriptor {
  certBody: string
  use?: 'signing' | 'encryption'
}

const buildKeyDescriptor = ({certBody, use}: KeyDescriptor) => `
    <KeyDescriptor${use ? ` use="${use}"` : ''}>
      <KeyInfo xmlns="http://www.w3.org/2000/09/xmldsig#">
        <X509Data>
          <X509Certificate>${certBody}</X509Certificate>
        </X509Data>
      </KeyInfo>
    </KeyDescriptor>`

export const buildIdPMetadata = (
  keyDescriptors: KeyDescriptor[]
) => `<?xml version="1.0" encoding="UTF-8"?>
<EntityDescriptor entityID="https://idp.example.com/metadata" xmlns="urn:oasis:names:tc:SAML:2.0:metadata">
  <IDPSSODescriptor protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">${keyDescriptors.map(buildKeyDescriptor).join('')}
    <SingleSignOnService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST" Location="https://idp.example.com/sso/saml"/>
  </IDPSSODescriptor>
</EntityDescriptor>`
