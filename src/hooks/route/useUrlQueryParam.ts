import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

interface UseQueryParamReturn {
    value: string | null,
    updateQueryParam: (queryValue: string) => void, 
    deleteQueryParam: () => void,
}

export const useUrlQueryParam = (queryKey: string): UseQueryParamReturn => {
    const [searchParams, setSearchParams] = useSearchParams();

    const value = searchParams.get(queryKey);

    const updateQueryParam = useCallback((queryValue: string) => {
        setSearchParams((prev) => {
            const nextParams = new URLSearchParams(prev);
            nextParams.set(queryKey, queryValue);
            return nextParams;
        }, { replace: true });
    }, [setSearchParams, queryKey]);

    const deleteQueryParam = useCallback(() => {
        setSearchParams((prev) => {
            const nextParams = new URLSearchParams(prev);
            nextParams.delete(queryKey);
            return nextParams;
        }, { replace: true });
    }, [setSearchParams, queryKey]);

    return { value, updateQueryParam, deleteQueryParam };
}