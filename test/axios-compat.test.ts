import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
}));

vi.mock('../src/assets/js/lib/admin-api', () => ({
    adminApi: mocks,
}));

import axios from '../src/assets/js/lib/axios-compat';

describe('axios-compat', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        for (const fn of Object.values(mocks)) {
            fn.mockResolvedValue({ data: { ok: true }, status: 200, headers: {} });
        }
    });

    it('is callable as axios(config) and dispatches by method', async () => {
        await axios({ url: '/admin/test', method: 'GET', headers: { Accept: 'application/json' } });
        expect(mocks.get).toHaveBeenCalledWith('/admin/test', {
            headers: { Accept: 'application/json' },
            params: undefined,
            signal: undefined,
            responseType: undefined,
        });

        await axios({ url: '/admin/test', method: 'POST', data: { a: 1 } });
        expect(mocks.post).toHaveBeenCalledWith('/admin/test', { a: 1 }, {
            headers: undefined,
            params: undefined,
            signal: undefined,
            responseType: undefined,
        });

        await axios({ url: '/admin/test', method: 'DELETE', data: { id: 2 } });
        expect(mocks.delete).toHaveBeenCalledWith('/admin/test', { id: 2 }, {
            headers: undefined,
            params: undefined,
            signal: undefined,
            responseType: undefined,
        });
    });

    it('supports axios(url, config) and axios.request(config)', async () => {
        await axios('/admin/items', { params: { page: 2 } });
        expect(mocks.get).toHaveBeenCalledWith('/admin/items', {
            headers: undefined,
            params: { page: 2 },
            signal: undefined,
            responseType: undefined,
        });

        await axios.request({ url: '/admin/items', method: 'PUT', data: { x: 3 } });
        expect(mocks.put).toHaveBeenCalledWith('/admin/items', { x: 3 }, {
            headers: undefined,
            params: undefined,
            signal: undefined,
            responseType: undefined,
        });
    });

    it('keeps get/post/put/patch/delete helpers and wraps errors with isAxiosError', async () => {
        mocks.post.mockRejectedValueOnce(Object.assign(new Error('Boom'), { response: { status: 400, data: 'bad', headers: {} } }));
        await expect(axios.post('/admin/fail', { a: 1 })).rejects.toMatchObject({
            message: 'Boom',
            isAxiosError: true,
            response: { status: 400, data: 'bad' },
        });
    });
});
