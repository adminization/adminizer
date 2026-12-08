import {describe, expect, it, vi} from "vitest";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import * as uiKeys from "../src/lib/ui-i18n/uiTranslationKeys";
import ru from "../src/translations/ru.json";

vi.mock("../src/lib/Adminizer", () => ({Adminizer: {log: {error: vi.fn(), debug: vi.fn(), warn: vi.fn()}}}));

/** Every string the browser gets from the panel and every title of its own models has a Russian translation. */
describe("Russian translations", () => {
    it("cover every key the browser asks for", () => {
        const keys = new Set(Object.values(uiKeys).flat() as string[]);
        expect([...keys].filter((key) => !(key in ru))).toEqual([]);
    });

    it("reach the header of every page: its keys go with the common ones", () => {
        const header = readFileSync(resolve(__dirname, "../src/assets/js/components/app-sidebar-header.tsx"), "utf8");
        const keys = [...header.matchAll(/\bt\('([^']+)'\)/g)].map((match) => match[1]);
        expect(keys.length).toBeGreaterThan(0);
        expect(keys.filter((key) => !(uiKeys.COMMON_UI_TRANSLATION_KEYS as readonly string[]).includes(key))).toEqual([]);
    });

    it("cover the field titles of the panel's own users and groups", async () => {
        const {getDefaultConfig} = await import("../src/system/defaults");
        const models = getDefaultConfig().models as Record<string, any>;
        const titles = ["User", "Group"].flatMap((model) =>
            Object.values(models[model].fields ?? {}).map((field: any) => field.title as string));
        expect(titles.filter((title) => !(title in ru))).toEqual([]);
    });
});
