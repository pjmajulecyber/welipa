import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useApi } from '@/api/ApiProvider';
import type { AppNotification, NotificationSettings, UpdateMeRequest } from '@/api/schemas';

import { qk } from '../queryKeys';

export function useMe() {
  const api = useApi();
  return useQuery({ queryKey: qk.me, queryFn: () => api.getMe(), staleTime: 5 * 60_000 });
}

export function useUpdateMe() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({ mutationFn: (req: UpdateMeRequest) => api.updateMe(req), onSuccess: (me) => qc.setQueryData(qk.me, me) });
}

export function useDevices() {
  const api = useApi();
  return useQuery({ queryKey: ['me', 'devices'], queryFn: () => api.listDevices() });
}

export function useRemoveDevice() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => api.removeDevice(id), onSuccess: () => qc.invalidateQueries({ queryKey: ['me', 'devices'] }) });
}

export function useNotifications() {
  const api = useApi();
  return useQuery({ queryKey: qk.notifications, queryFn: () => api.listNotifications(), refetchInterval: 60_000 });
}

export function useMarkNotificationRead() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.markNotificationRead(id),
    onSuccess: (_r, id) => qc.setQueryData<AppNotification[]>(qk.notifications, (list) => list?.map((n) => (n.id === id ? { ...n, read: true } : n))),
  });
}

export function useNotificationSettings() {
  const api = useApi();
  return useQuery({ queryKey: ['me', 'notification-settings'], queryFn: () => api.getNotificationSettings() });
}

export function useUpdateNotificationSettings() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (s: Partial<NotificationSettings>) => api.updateNotificationSettings(s),
    onSuccess: (s) => qc.setQueryData(['me', 'notification-settings'], s),
  });
}
