import { basicSetup, EditorView } from 'codemirror';
import { oneDark } from '@codemirror/theme-one-dark';
import { languageNames } from './languages.js';

const loadCpp = () => import('@codemirror/lang-cpp').then(({ cpp }) => cpp());
const syntax = {
  c: loadCpp, cpp: loadCpp,
  javascript: () => import('@codemirror/lang-javascript').then(({ javascript }) => javascript()),
  go: () => import('@codemirror/lang-go').then(({ go }) => go()),
  java: () => import('@codemirror/lang-java').then(({ java }) => java()),
  python: () => import('@codemirror/lang-python').then(({ python }) => python()),
  rust: () => import('@codemirror/lang-rust').then(({ rust }) => rust()),
};

export async function createEditor(parent, doc, language, saveDraft) {
  const highlighting = await syntax[language]?.();
  if (!parent.isConnected) return;
  return new EditorView({
    parent,
    doc,
    extensions: [
      basicSetup, highlighting ?? [], oneDark, EditorView.lineWrapping,
      EditorView.contentAttributes.of({ 'aria-label': `${languageNames[language]} solution` }),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) saveDraft(update.state.doc.toString());
      }),
    ],
  });
}
