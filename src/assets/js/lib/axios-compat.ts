import type { HttpRequestHeaders } from '@inertiajs/core';
import { adminApi, type HttpRequestOptions } from '@/lib/admin-api';

type QueryParams = Record<string, unknown>;

export interface AxiosRequestConfig {
    url?: string;
    method?: string;
    headers?: HttpRequestHeaders;
    params?: QueryParams;
    signal?: AbortSignal;
    data?: unknown;
    responseType?: HttpRequestOptions['responseType'];
    withCredentials?: boolean;
}

export interface AxiosResponse<T = unknown> {
    data: T;
    status: number;
    headers: Record<string, string>;
}

export interface AxiosError<T = unknown> extends Error {
    isAxiosError: true;
    response?: AxiosResponse<T>;
}

const legacyAxiosMessage = 'axios-compat is a legacy compatibility API. Please use adminApi from @/lib/admin-api instead.';

const warnAboutLegacyAxios = (): void => {
    console.log(legacyAxiosMessage);
};

warnAboutLegacyAxios();

const toAxiosError = (error: unknown): AxiosError => {
    if (typeof error === 'object' && error !== null && 'isAxiosError' in error) {
        return error as AxiosError;
    }

    const message = error instanceof Error ? error.message : 'Request failed';
    const nextError = new Error(message) as AxiosError;
    nextError.isAxiosError = true;

    const response = (error as { response?: AxiosResponse }).response;
    if (response) {
        nextError.response = response;
    }

    return nextError;
};

const toOptions = (config?: AxiosRequestConfig): HttpRequestOptions | undefined => {
    if (!config) return undefined;
    return {
        headers: config.headers,
        params: config.params,
        signal: config.signal,
        responseType: config.responseType,
    };
};

async function dispatchRequest<T = unknown>(config: AxiosRequestConfig): Promise<AxiosResponse<T>> {
    warnAboutLegacyAxios();

    const url = config.url ?? '';
    const method = (config.method ?? 'get').toLowerCase();
    const options = toOptions(config);

    try {
        switch (method) {
            case 'post':
                return await adminApi.post<T>(url, config.data, options);
            case 'put':
                return await adminApi.put<T>(url, config.data, options);
            case 'patch':
                return await adminApi.patch<T>(url, config.data, options);
            case 'delete':
                return await adminApi.delete<T>(url, config.data, options);
            case 'get':
            default:
                return await adminApi.get<T>(url, options);
        }
    } catch (error) {
        throw toAxiosError(error);
    }
}

interface AxiosCompatInstance {
    <T = unknown>(config: AxiosRequestConfig): Promise<AxiosResponse<T>>;
    <T = unknown>(url: string, config?: AxiosRequestConfig): Promise<AxiosResponse<T>>;
    request<T = unknown>(config: AxiosRequestConfig): Promise<AxiosResponse<T>>;
    get<T = unknown>(url: string, config?: AxiosRequestConfig): Promise<AxiosResponse<T>>;
    post<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<AxiosResponse<T>>;
    put<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<AxiosResponse<T>>;
    patch<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<AxiosResponse<T>>;
    delete<T = unknown>(url: string, config?: AxiosRequestConfig): Promise<AxiosResponse<T>>;
    isAxiosError(error: unknown): error is AxiosError;
}

const axiosCallable = <T = unknown>(
    urlOrConfig: string | AxiosRequestConfig,
    config?: AxiosRequestConfig,
): Promise<AxiosResponse<T>> => {
    const resolved: AxiosRequestConfig =
        typeof urlOrConfig === 'string'
            ? { ...(config ?? {}), url: urlOrConfig }
            : urlOrConfig;
    return dispatchRequest<T>(resolved);
};

const axios: AxiosCompatInstance = Object.assign(axiosCallable, {
    request<T = unknown>(config: AxiosRequestConfig): Promise<AxiosResponse<T>> {
        return dispatchRequest<T>(config);
    },

    get<T = unknown>(url: string, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
        return dispatchRequest<T>({ ...(config ?? {}), method: 'get', url });
    },

    post<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
        return dispatchRequest<T>({ ...(config ?? {}), method: 'post', url, data });
    },

    put<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
        return dispatchRequest<T>({ ...(config ?? {}), method: 'put', url, data });
    },

    patch<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
        return dispatchRequest<T>({ ...(config ?? {}), method: 'patch', url, data });
    },

    delete<T = unknown>(url: string, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
        return dispatchRequest<T>({ ...(config ?? {}), method: 'delete', url });
    },

    isAxiosError(error: unknown): error is AxiosError {
        return Boolean(error && typeof error === 'object' && 'isAxiosError' in error);
    },
});

export default axios;
