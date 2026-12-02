import { basicSetup, EditorView } from 'codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { oneDark } from '@codemirror/theme-one-dark';

export function createEditor(parent, doc, saveDraft) {
  return new EditorView({
    parent,
    doc,
    extensions: [
      basicSetup, javascript(), oneDark, EditorView.lineWrapping,
      EditorView.contentAttributes.of({ 'aria-label': 'JavaScript solution' }),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) saveDraft(update.state.doc.toString());
      }),
    ],
  });
}
