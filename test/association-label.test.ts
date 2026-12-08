import {describe, expect, it} from "vitest";
import {ListQueryBuilder} from "../src/lib/list-query-builder/ListQueryBuilder";
import {formatExportValue} from "../src/controllers/exportData";

/**
 * A list and an export name a related record by the fields of that record: a place
 * with a `title` refers to a city with a `name`, and the city is shown by its name.
 */
describe("the name of a related record", () => {
    const place = {id: 1, title: "Place 1", city: {id: 7, name: "City 7"}, tags: [{id: 1, title: "Tag 1"}, {id: 2, name: "Tag 2"}]};
    const fields = (cityConfig: Record<string, unknown> = {}) => ({
        title: {config: {title: "title"}, model: {type: "string"}},
        city: {config: {title: "city", identifierField: "id"}, model: {type: "association", model: "city"}, modelConfig: cityConfig},
        tags: {config: {title: "tags", identifierField: "id"}, model: {type: "association-many", collection: "tag"}, modelConfig: {}},
    }) as any;
    const model = {
        primaryKey: "id",
        attributes: {id: {type: "number"}, title: {type: "string"}, city: {type: "association", model: "city"}, tags: {type: "association-many", collection: "tag"}},
        find: async () => [structuredClone(place)],
        count: async () => 1,
    } as any;

    it("is taken from the related record in a list, not from the row", async () => {
        const result = await new ListQueryBuilder(model, fields(), {} as any).execute({page: 1, limit: 10});
        expect(result.data[0]).toMatchObject({city: "City 7", tags: "Tag 1, Tag 2"});
    });

    it("follows titleField of the related model, and falls back to the identifier", async () => {
        const result = await new ListQueryBuilder(model, fields({titleField: "code"}), {} as any).execute({page: 1, limit: 10});
        expect(result.data[0].city).toBe(7);
    });

    it("is the value of titleField in an export, not the name of the field", () => {
        expect(formatExportValue({id: 7, name: "City 7", code: "C7"}, fields({titleField: "code"}).city)).toBe("C7");
        expect(formatExportValue({id: 7, name: "City 7"}, fields().city)).toBe("City 7");
        expect(formatExportValue(place.tags, fields().tags)).toBe("Tag 1, Tag 2");
    });
});
