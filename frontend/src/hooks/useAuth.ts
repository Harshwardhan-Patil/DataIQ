import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authService } from '../services/auth';
import { useAuthStore } from '../store';
import type { LoginCredentials, RegisterCredentials } from '../types/auth';
import { QUERY_KEYS } from '../utils/constants';

export const useAuth = () => {
  const queryClient = useQueryClient();
  const setAuthState = useAuthStore((state) => state.login);
  const clearAuthState = useAuthStore((state) => state.logout);
  const setLoading = useAuthStore(state => state.setLoading);

  // Login mutation
  const loginMutation = useMutation({
    mutationFn: (credentials: LoginCredentials) => authService.login(credentials),
    onMutate: () => {
      setLoading(true);
    },
    onSuccess: (data) => {
      setAuthState(data.user, data.tokens);
      queryClient.setQueryData([QUERY_KEYS.USER], data.user);
    },
    onError: (error) => {
      console.error('Login failed:', error);
      setLoading(false);
    },
  });

  // Register mutation
  const registerMutation = useMutation({
    mutationFn: (credentials: RegisterCredentials) => authService.register(credentials),
    onMutate: () => {
      setLoading(true);
    },
    onSuccess: (data) => {
      setAuthState(data.user, data.tokens);
      queryClient.setQueryData([QUERY_KEYS.USER], data.user);
    },
    onError: (error) => {
      console.error('Registration failed:', error);
      setLoading(false);
    },
  });

  // Logout mutation
  const logoutMutation = useMutation({
    mutationFn: () => authService.logout(),
    onSuccess: () => {
      clearAuthState();
      queryClient.clear();
    },
    onError: (error) => {
      console.error('Logout failed:', error);
      // Clear state anyway on logout error
      clearAuthState();
      queryClient.clear();
    },
  });

  // Get current user query
  const { data: user, isLoading: isLoadingUser } = useQuery({
    queryKey: [QUERY_KEYS.USER],
    queryFn: () => authService.getCurrentUser(),
    enabled: useAuthStore.getState().isAuthenticated,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  return {
    login: loginMutation.mutateAsync,
    register: registerMutation.mutateAsync,
    logout: logoutMutation.mutate,
    user,
    isLoading: loginMutation.isPending || registerMutation.isPending || isLoadingUser,
    isAuthenticated: useAuthStore((state) => state.isAuthenticated),
    loginError: loginMutation.error,
    registerError: registerMutation.error,
  };
};
