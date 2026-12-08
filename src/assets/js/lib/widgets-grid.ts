import type { Widget, WidgetLayoutItem } from "@/types";

/** Columns of the dashboard grid at each breakpoint. */
export const WIDGET_GRID_COLS = { lg: 8, md: 6, sm: 4, xs: 2, xxs: 1 } as const;

export type WidgetBreakpoint = keyof typeof WIDGET_GRID_COLS;
export type WidgetsLayouts = Record<WidgetBreakpoint, WidgetLayoutItem[]>;

const breakpoints = Object.keys(WIDGET_GRID_COLS) as WidgetBreakpoint[];

function sizeOf(widget: Pick<Widget, "size">, cols: number): { w: number, h: number } {
    return { w: Math.min(widget.size?.w || 1, cols), h: widget.size?.h || 1 };
}

/** Lays widgets out row by row at every breakpoint, wrapping at its own number of columns. */
export function layoutWidgets(widgets: Pick<Widget, "id" | "size">[]): WidgetsLayouts {
    const layouts = {} as WidgetsLayouts;
    for (const breakpoint of breakpoints) {
        const cols = WIDGET_GRID_COLS[breakpoint];
        let x = 0, y = 0, rowHeight = 0;
        layouts[breakpoint] = widgets.map((widget) => {
            const { w, h } = sizeOf(widget, cols);
            if (x + w > cols) {
                x = 0;
                y += rowHeight;
                rowHeight = 0;
            }
            const item = { x, y, w, h, i: widget.id, id: widget.id };
            x += w;
            rowHeight = Math.max(rowHeight, h);
            return item;
        });
    }
    return layouts;
}

/** Puts a widget after the last one at every breakpoint, on a new row when it does not fit. */
export function appendWidget(layouts: WidgetsLayouts, widget: Pick<Widget, "id" | "size">): WidgetsLayouts {
    const result = { ...layouts };
    for (const breakpoint of breakpoints) {
        const cols = WIDGET_GRID_COLS[breakpoint];
        const items = layouts[breakpoint] ?? [];
        const { w, h } = sizeOf(widget, cols);
        const last = items[items.length - 1];
        let x = last ? last.x + last.w : 0;
        let y = last ? last.y : 0;
        if (x + w > cols) {
            x = 0;
            y = items.reduce((bottom, item) => Math.max(bottom, item.y + item.h), 0);
        }
        result[breakpoint] = [...items, { x, y, w, h, i: widget.id, id: widget.id }];
    }
    return result;
}
