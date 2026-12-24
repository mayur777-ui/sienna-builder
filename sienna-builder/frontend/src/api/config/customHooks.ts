import {
  useQuery,
  useMutation,
  useQueryClient,
  QueryKey,
  UseQueryOptions,
  UseMutationOptions,
} from '@tanstack/react-query';

export function useApiGet<T>(
  queryKey: QueryKey,
  fetcher: () => Promise<T>,
  options?: Omit<UseQueryOptions<T>, 'queryKey' | 'queryFn'>
) {
  return useQuery<T>({ queryKey, queryFn: fetcher, ...options });
}

export function useApiSend<TData, TVariables>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  invalidateKey?: QueryKey[],
  options?: Omit<UseMutationOptions<TData, Error, TVariables>, 'mutationFn'>,
  onSuccess?: (data: TData) => void
) {
  const queryClient = useQueryClient();
  // Pull onSuccess out of options so spreading the rest cannot shadow the cache
  // invalidation below. All three (invalidation, options.onSuccess, positional) run.
  const { onSuccess: optionsOnSuccess, ...restOptions } = options ?? {};

  return useMutation<TData, Error, TVariables>({
    mutationFn,
    ...restOptions,
    onSuccess: (data, variables, onMutateResult, context) => {
      invalidateKey?.forEach((key) => {
        queryClient.invalidateQueries({ queryKey: key });
      });
      optionsOnSuccess?.(data, variables, onMutateResult, context);
      onSuccess?.(data);
    },
  });
}
