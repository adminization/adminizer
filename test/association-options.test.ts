import "reflect-metadata";
import {afterEach, describe, expect, it, vi} from "vitest";
import {Sequelize} from "sequelize-typescript";
import {DataTypes} from "sequelize";
import {Adminizer} from "../src/lib/Adminizer";
import {DataAccessor} from "../src/lib/DataAccessor";
import {SequelizeAdapter} from "../src/lib/model/adapter/sequelize";
import {ASSOCIATION_OPTIONS_LIMIT, FieldsHelper} from "../src/helpers/fieldsHelper";
import inertiaAddHelper from "../src/helpers/inertiaAddHelper";
import {associationOptions} from "../src/controllers/associationOptions";

vi.mock("winston", () => {
    const logger = {info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn(), verbose: vi.fn(), silly: vi.fn(), close: vi.fn()};
    const winston = {
        format: {combine: vi.fn(() => ({})), timestamp: vi.fn(() => ({})), printf: vi.fn(() => ({}))},
        transports: {Console: class Console {}, File: class File {}},
        createLogger: vi.fn(() => logger),
    };
    return {...winston, default: winston};
});

/**
 * A form does not load a whole related table into an association field: it gets the
 * first ASSOCIATION_OPTIONS_LIMIT records and the selected ones, a view only the
 * selected ones, and the form searches the rest by a request.
 */
describe("association options", () => {
    const connections: Sequelize[] = [];
    afterEach(async () => {
        await Promise.all(connections.splice(0).map((orm) => orm.close()));
    });

    async function buildContext(cityCount: number, placeConfig: Record<string, unknown> = {}) {
        const orm = new Sequelize({dialect: "sqlite", storage: ":memory:", logging: false});
        connections.push(orm);
        const CityModel = orm.define("City", {name: DataTypes.STRING});
        const PlaceModel = orm.define("Place", {title: DataTypes.STRING});
        PlaceModel.belongsTo(CityModel, {foreignKey: "cityId", as: "city"});
        await orm.sync({force: true});
        await CityModel.bulkCreate(Array.from({length: cityCount}, (_, i) => ({id: i + 1, name: `City ${String(i + 1).padStart(3, "0")}`})));

        const adapter = new SequelizeAdapter(orm);
        const adminizer = new Adminizer([adapter]);
        adminizer.config = {routePrefix: "/admin", auth: {enable: false}, models: {City: {}, Place: placeConfig}} as any;
        // The form actions are not under test: the menu is built by Adminizer.init()
        (adminizer as any).menuHelper = {hasGlobalActions: () => false};
        const placeModel = new adapter.Model("Place", PlaceModel);
        adminizer.modelHandler.add("City", new adapter.Model("City", CityModel));
        adminizer.modelHandler.add("Place", placeModel);

        const modelResource = {name: "Place", config: {add: true, edit: true, ...placeConfig}, model: placeModel, uri: "/admin/model/Place"} as any;
        const req = {
            adminizer,
            user: {id: 1, isAdministrator: true},
            i18n: {__: (s: string) => s},
            params: {},
            query: {},
        } as any;
        const fieldsFor = (action: "add" | "edit" | "view") => new DataAccessor(adminizer, req.user, modelResource, action).getFieldsConfig();
        return {req, modelResource, fieldsFor};
    }

    const ids = (records: Record<string, any>[]) => records.map((record) => record.id);

    it("gives the form the first records by name and the selected one beyond them", async () => {
        const ctx = await buildContext(150);
        const fields = await FieldsHelper.loadAssociations(ctx.req, ctx.fieldsFor("edit"), "edit", undefined, {city: {id: 150, name: "City 150"}});

        const config = fields.city.config;
        expect(config.recordsTruncated).toBe(true);
        expect(config.records).toHaveLength(ASSOCIATION_OPTIONS_LIMIT + 1);
        expect(ids(config.records!.slice(0, 3))).toEqual([1, 2, 3]);
        expect(ids(config.records!).at(-1)).toBe(150);
    });

    it("gives a view the selected record only", async () => {
        const ctx = await buildContext(150);
        const fields = await FieldsHelper.loadAssociations(ctx.req, ctx.fieldsFor("view"), "view", undefined, {city: 120});

        expect(ids(fields.city.config.records!)).toEqual([120]);
        expect(fields.city.config.recordsTruncated).toBe(false);
    });

    it("loads a small related model whole and leaves the form without a search", async () => {
        const ctx = await buildContext(5);
        const fields = await FieldsHelper.loadAssociations(ctx.req, ctx.fieldsFor("add"), "add");

        expect(fields.city.config.records).toHaveLength(5);
        expect(fields.city.config.recordsTruncated).toBe(false);
        const props = await inertiaAddHelper(ctx.req, ctx.modelResource, fields);
        expect(props.fields.find((f) => f.name === "city")?.optionsUrl).toBeUndefined();
    });

    it("points the form of a large related model to the search of its form", async () => {
        const ctx = await buildContext(150);
        const addFields = await FieldsHelper.loadAssociations(ctx.req, ctx.fieldsFor("add"), "add");
        const addProps = await inertiaAddHelper(ctx.req, ctx.modelResource, addFields);
        expect(addProps.fields.find((f) => f.name === "city")?.optionsUrl).toBe("/admin/model/Place/association-options/add/city");

        const editFields = await FieldsHelper.loadAssociations(ctx.req, ctx.fieldsFor("edit"), "edit", undefined, {id: 1, city: 7});
        const editProps = await inertiaAddHelper(ctx.req, ctx.modelResource, editFields, {id: 1, city: 7} as any);
        const city = editProps.fields.find((f) => f.name === "city")!;
        expect(city.optionsUrl).toBe("/admin/model/Place/association-options/edit/city");
        expect(city.value).toEqual([7]);

        const viewProps = await inertiaAddHelper(ctx.req, ctx.modelResource, editFields, {id: 1, city: 7} as any, true);
        expect(viewProps.fields.find((f) => f.name === "city")?.optionsUrl).toBeUndefined();
    });

    it("searches the options by the name of the related record", async () => {
        const ctx = await buildContext(150);
        const field = ctx.fieldsFor("edit").city;

        expect(ids(await FieldsHelper.findAssociationOptions(ctx.req, field, "City 14"))).toEqual([140, 141, 142, 143, 144, 145, 146, 147, 148, 149]);
        expect(await FieldsHelper.findAssociationOptions(ctx.req, field, "")).toHaveLength(ASSOCIATION_OPTIONS_LIMIT);
    });

    it("answers the search request with options, and 404 for a field that is not an association", async () => {
        const ctx = await buildContext(150);
        const send = async (field: string, search: string) => {
            let status = 200;
            let body: any;
            const res = {
                status: (code: number) => { status = code; return res; },
                json: (payload: any) => { body = payload; return res; },
            } as any;
            await associationOptions("edit")({...ctx.req, params: {modelResourceName: "Place", field}, query: {search}, originalUrl: "/admin/model/Place"} as any, res);
            return {status, body};
        };

        expect(await send("city", "City 150")).toEqual({status: 200, body: {options: [{label: "City 150", value: 150}]}});
        expect((await send("title", "x")).status).toBe(404);
        expect((await send("missing", "x")).status).toBe(404);
    });

    it("narrows the options and their search by options.where, keeping the selected record", async () => {
        const ctx = await buildContext(150, {fields: {city: {options: {where: {name: {endsWith: "5"}}}}}});
        const fields = await FieldsHelper.loadAssociations(ctx.req, ctx.fieldsFor("edit"), "edit", undefined, {city: 7});
        const loaded = ids(fields.city.config.records!);
        expect(loaded.slice(0, 3)).toEqual([5, 15, 25]);
        expect(loaded).toHaveLength(16);
        expect(loaded.at(-1)).toBe(7);
        expect(fields.city.config.recordsTruncated).toBe(false);

        expect(ids(await FieldsHelper.findAssociationOptions(ctx.req, ctx.fieldsFor("edit").city, "City 1"))).toEqual([105, 115, 125, 135, 145]);
    });
});
