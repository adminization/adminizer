import {describe, expect, it, vi} from "vitest";
import {I18n} from "../src/lib/I18n";

vi.mock("../src/lib/Adminizer", () => ({Adminizer: {log: {error: vi.fn(), debug: vi.fn(), warn: vi.fn()}}}));

/**
 * The words a host adds with appendLocale win over the panel's own dictionary,
 * also after a later request reads the panel's files again.
 */
describe("I18n.appendLocale", () => {
    it("keeps the host's translation over the panel's own on every request", () => {
        new I18n({locales: ["ru"], defaultLocale: "ru"});
        I18n.appendLocale("ru", {Timezone: "Часовой пояс", "Host phrase": "Фраза хоста"});

        const request = new I18n({locales: ["ru"], defaultLocale: "ru"});
        expect(request.__("Timezone")).toBe("Часовой пояс");
        expect(request.__("Host phrase")).toBe("Фраза хоста");
        expect(request.__("Save")).toBe("Сохранить");
        expect(I18n.getLocales().ru.Timezone).toBe("Часовой пояс");
    });
});
