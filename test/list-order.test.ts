import {describe, expect, it, vi} from "vitest";
import {ListQueryBuilder} from "../src/lib/list-query-builder/ListQueryBuilder";

/**
 * A list is not ordered by a json field (PostgreSQL has no ordering operator for
 * json) or by a collection: such a sort falls back to the default order.
 */
describe("list order", () => {
    const fields = {
        name: {config: {title: "name"}, model: {type: "string"}},
        point: {config: {title: "point"}, model: {type: "json"}},
        tags: {config: {title: "tags"}, model: {type: "association-many", collection: "tag"}},
    } as any;

    const sortOf = async (sort: string) => {
        const find = vi.fn(async () => []);
        const model = {primaryKey: "id", attributes: {}, find, count: async () => 0} as any;
        await new ListQueryBuilder(model, fields, {} as any).execute({page: 1, limit: 10, sort, sortDirection: "ASC"});
        return (find.mock.calls[0] as any[])[0].sort;
    };

    it("orders by a plain field", async () => {
        expect(await sortOf("name")).toBe("name ASC");
    });

    it("falls back to the default order for a json field and a collection", async () => {
        expect(await sortOf("point")).toBe("createdAt DESC");
        expect(await sortOf("tags")).toBe("createdAt DESC");
    });
});
