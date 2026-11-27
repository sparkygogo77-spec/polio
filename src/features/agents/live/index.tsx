"use client";
/**
 * 🧩 SETPICK 4, Part D item 8 (J, 26 Nov: live Builder copies instead of pictures): a round's options can be the real
 * Builder part, drawn live, one variant each, in place of their pictures.
 *
 * How a lane makes a live round:
 *   1. It builds its options as variants of one part, behind a `variant` prop, on its branch (inert until a round names them).
 *   2. It registers the part once here: `registerLivePart("<name>", ({ variant, width, height }) => <Part look={variant} … />)`,
 *      with sample data of its own so it draws without the Helper; it adds the import of its file to `parts.tsx`.
 *   3. Once that branch is merged (or on a preview build), it writes the round with `live: { part: "<name>" }` and each
 *      option with `variant: "<its look>"`, keeping `picture` as the fallback.
 *   4. The round view draws each option through `LiveOption` (RoundSwap.tsx): the registered part in the option's box,
 *      or, when the part is not registered here or it throws, the picture as before.
 *   5. J's Choose and his line go back as for any round; the coordinator then keeps the chosen variant and drops the rest.
 */
export * from "./registry";
import "./parts";
