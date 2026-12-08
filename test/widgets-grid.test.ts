import {describe, expect, it} from "vitest";
import {appendWidget, layoutWidgets} from "../src/assets/js/lib/widgets-grid";

/**
 * The default dashboard is laid out at every breakpoint by its own number of
 * columns (8, 6, 4, 2, 1): a row wraps where the grid ends.
 */
describe("dashboard grid", () => {
    const widgets = [1, 1, 2, 2, 1, 1].map((w, index) => ({id: `w${index + 1}`, size: {w, h: 1}}));
    const positions = (items: {x: number, y: number}[]) => items.map(({x, y}) => [x, y]);

    it("keeps eight columns in one row on a wide screen", () => {
        expect(positions(layoutWidgets(widgets).lg)).toEqual([[0, 0], [1, 0], [2, 0], [4, 0], [6, 0], [7, 0]]);
    });

    it("wraps at six columns on a middle screen", () => {
        expect(positions(layoutWidgets(widgets).md)).toEqual([[0, 0], [1, 0], [2, 0], [4, 0], [0, 1], [1, 1]]);
    });

    it("narrows a widget wider than the grid", () => {
        const layout = layoutWidgets([{id: "wide", size: {w: 4, h: 2}}, {id: "next", size: {w: 1, h: 1}}]);
        expect(layout.xs).toEqual([
            {x: 0, y: 0, w: 2, h: 2, i: "wide", id: "wide"},
            {x: 0, y: 2, w: 1, h: 1, i: "next", id: "next"},
        ]);
        expect(layout.xxs.map((item) => item.w)).toEqual([1, 1]);
    });

    it("adds a widget after the last one, on a new row when it does not fit", () => {
        const added = appendWidget(layoutWidgets(widgets), {id: "new", size: {w: 2, h: 1}});
        expect(added.lg.at(-1)).toMatchObject({x: 0, y: 1, w: 2});
        expect(added.md.at(-1)).toMatchObject({x: 2, y: 1, w: 2});
    });
});
