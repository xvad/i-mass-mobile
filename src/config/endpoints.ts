export const EndPoints = {
  auth: {
    login: '/api/v1/mobile/auths/login',
    register: '/api/v1/mobile/auths/register',
    registerHost: '/api/v1/mobile/auths/register-host',
    logout: '/api/v1/mobile/auths/logout',
  },
  users: {
    profile: '/api/v1/mobile/users/profile',
    updateProfile: '/api/v1/mobile/users/profile/update',
    expoToken: '/api/v1/mobile/users/expo-token',
    deleteAccount: '/api/v1/mobile/users/delete-account',
  },
  printers: {
    nearby: '/api/v1/mobile/printers/nearby',
    detail: (id: number | string) => `/api/v1/mobile/printers/${id}/show`,
  },
  printJobs: {
    create: '/api/v1/mobile/print-jobs/create',
    mine: '/api/v1/mobile/print-jobs/my-jobs',
    myPending: '/api/v1/mobile/print-jobs/my-pending',
    inbox: '/api/v1/mobile/print-jobs/pending-host',
    detail: (id: number | string) => `/api/v1/mobile/print-jobs/${id}/show`,
    uploadDoc: (id: number | string) => `/api/v1/mobile/print-jobs/${id}/documents/upload`,
    deleteDoc: (id: number | string, docId: number | string) =>
      `/api/v1/mobile/print-jobs/${id}/documents/${docId}/delete`,
    updateDoc: (id: number | string, docId: number | string) =>
      `/api/v1/mobile/print-jobs/${id}/documents/${docId}/update`,
    updateOptions: (id: number | string) => `/api/v1/mobile/print-jobs/${id}/update-options`,
    accept: (id: number | string) => `/api/v1/mobile/print-jobs/${id}/accept`,
    reject: (id: number | string) => `/api/v1/mobile/print-jobs/${id}/reject`,
    startPrinting: (id: number | string) => `/api/v1/mobile/print-jobs/${id}/start-printing`,
    ready: (id: number | string) => `/api/v1/mobile/print-jobs/${id}/ready`,
    deliver: (id: number | string) => `/api/v1/mobile/print-jobs/${id}/deliver`,
  },
  payments: {
    initiate: (id: number | string) => `/api/v1/mobile/payments/${id}/initiate`,
  },
  chat: {
    history: (id: number | string) => `/api/v1/mobile/chat/${id}/history`,
  },
  ratings: {
    create: (id: number | string) => `/api/v1/mobile/ratings/${id}/create`,
  },
  notifications: {
    mine: '/api/v1/mobile/notifications/my-notifications',
  },
};

export const WsEndPoints = {
  chat: (jobId: number | string) => `/ws/chat/${jobId}/`,
  jobStatus: (jobId: number | string) => `/ws/print-job/${jobId}/status/`,
  hostInbox: '/ws/host/inbox/',
};
