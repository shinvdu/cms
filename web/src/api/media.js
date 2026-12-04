import http from './http';

export const list = (params) => http.get('/media', { params });
export const remove = (id) => http.delete(`/media/${id}`);

export function upload(file) {
  const form = new FormData();
  form.append('file', file);
  return http.post('/media/upload', form, { timeout: 60000 });
}

export default { list, upload, remove };