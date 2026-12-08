import {describe, expect, it, vi} from "vitest";
import {ListQueryBuilder} from "../src/lib/list-query-builder/ListQueryBuilder";

/**
 * `list.where` of the model config narrows the rows of a list and both its counters,
 * whatever the user searches or filters.
 */
describe("list.where", () => {
    const fields = {name: {config: {title: "name"}, model: {type: "string"}}} as any;
    const run = async (params: Record<string, unknown> = {}) => {
        const find = vi.fn(async () => []);
        const count = vi.fn(async () => 0);
        const model = {primaryKey: "id", attributes: {name: {type: "string"}}, find, count} as any;
        const dataAccessor = {modelResource: {config: {list: {where: {parentId: null}}}}} as any;
        await new ListQueryBuilder(model, fields, dataAccessor).execute({page: 1, limit: 10, ...params} as any);
        return {where: (find.mock.calls[0] as any[])[0].where, counts: count.mock.calls.map((call: any[]) => call[0])};
    };

    it("narrows the rows and both counters", async () => {
        const {where, counts} = await run();
        expect(where).toEqual({parentId: null});
        expect(counts).toEqual([{where: {parentId: null}}, {where: {parentId: null}}]);
    });

    it("is ANDed with the search of the user", async () => {
        const {where, counts} = await run({globalSearch: "Pizza"});
        expect(where).toEqual({and: [{parentId: null}, {name: {contains: "Pizza"}}]});
        expect(counts[0]).toEqual({where: {parentId: null}});
    });
});
