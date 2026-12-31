/** 📖 TERMTABS: a stand-in for `@/features/terms/TermText` in tests that load a chat panel by hand: the words as they are, none marked. */
export const PLAIN = (text) => text;
export const TermWords = ({ children }) => children(PLAIN);
