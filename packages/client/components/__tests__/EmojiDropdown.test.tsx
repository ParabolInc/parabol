import '../../tiptap/extensions/__tests__/installHappyDom'
import Document from '@tiptap/extension-document'
import Mention from '@tiptap/extension-mention'
import Paragraph from '@tiptap/extension-paragraph'
import Text from '@tiptap/extension-text'
import {PluginKey} from '@tiptap/pm/state'
import {Editor, EditorContent} from '@tiptap/react'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import renderSuggestion from '../../tiptap/extensions/renderSuggestion'
import {tiptapEmojiConfig} from '../../utils/tiptapEmojiConfig'
import MentionDropdown from '../MentionDropdown'

const mentionPluginKey = new PluginKey('testUserMention')
let editor: Editor
let root: Root

const mountEditor = async (users: {userId: string; preferredName: string; picture: string}[]) => {
  editor = new Editor({
    extensions: [
      Document,
      Paragraph,
      Text,
      Mention.extend({name: 'userMention'}).configure({
        suggestion: {
          char: '@',
          pluginKey: mentionPluginKey,
          items: () => users,
          render: renderSuggestion(MentionDropdown)
        }
      }),
      Mention.extend({name: 'emojiMention'}).configure(tiptapEmojiConfig)
    ]
  })
  const container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => {
    root.render(<EditorContent editor={editor} />)
  })
}

const type = async (text: string) => {
  await act(async () => {
    editor.commands.insertContent(text)
  })
}

const press = async (key: string) => {
  const event = new KeyboardEvent('keydown', {key, bubbles: true, cancelable: true})
  await act(async () => {
    editor.view.dom.dispatchEvent(event)
  })
  return event
}

afterEach(async () => {
  await act(async () => root.unmount())
  editor.destroy()
  document.body.replaceChildren()
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

test('Enter splits the paragraph after a picked mention and a colon', async () => {
  await mountEditor([{userId: 'user1', preferredName: 'Bobby', picture: ''}])
  await type('@bob')
  await press('Enter')
  expect(editor.getText()).toBe('@Bobby ')
  await type(':')
  await press('Enter')
  expect(editor.state.doc.childCount).toBe(2)
})

test('Enter still picks an emoji when the menu has matches', async () => {
  await mountEditor([])
  await type('Ship it :rocke')
  await press('Enter')
  expect(editor.getText()).toBe('Ship it 🚀 ')
  expect(editor.state.doc.childCount).toBe(1)
})

test('arrow keys pass through when the mention menu has no matches', async () => {
  await mountEditor([])
  await type('@zzz')
  expect(mentionPluginKey.getState(editor.state).active).toBe(true)
  const event = await press('ArrowDown')
  expect(event.defaultPrevented).toBe(false)
})
