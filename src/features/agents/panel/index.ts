/**
 * The coordinator panel's pieces (lane VOID), for LEFTDOCK to wire into the left panel. Each takes
 * `{ coord, feed, colour, priv }`: the coordinator's lanes.json row, the feed, its colour pair (`rankColours` or
 * `coloursOf` from ../manager), and whether Private is on.
 */
export { MessageVoid, type MessageVoidProps } from "./MessageVoid";
export { QuoteButton, QuoteComposer, sayPress } from "./QuoteComposer";
export { NOT_PAIRED_WORDS, BLOCKED_WORDS, READING_WORDS, canSend, emptyWords, hearPairing, needsPair, readAccess, sendWords, startPairing, stopPairing, useConnect } from "./connect";
export { Parts, ValueUnit, stepParts, readUnit, keepUnit, type ContextUnit } from "./ValueUnit";
export { ProductsPage, type ProductsPageProps } from "./ProductsPage";
export { LOOK_WORDS, VOID_LOOKS, productsOf, voidLines, withWholeLines, youGet, type VoidCoord, type VoidLook } from "./voidFeed";
