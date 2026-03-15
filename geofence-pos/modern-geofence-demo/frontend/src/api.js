import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';

const client = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
});

export const fetchStores = async () => {
  const { data } = await client.get('/stores');
  return data;
};

export const fetchOverview = async () => {
  const { data } = await client.get('/analytics/overview');
  return data;
};

export const runDemo = async (steps = 25) => {
  const { data } = await client.post('/demo/run', { steps });
  return data;
};

export const ingestEvent = async (payload) => {
  const { data } = await client.post('/events/ingest', payload);
  return data;
};

export const fetchRecommendation = async (storeId) => {
  const { data } = await client.get('/recommendations', {
    params: { store_id: storeId },
  });
  return data;
};

export const connectCluster = async (payload) => {
  const { data } = await client.post('/cluster/connect', payload);
  return data;
};

export const fetchClusterState = async () => {
  const { data } = await client.get('/cluster/current');
  return data;
};

export const connectMongo = async (payload) => {
  const { data } = await client.post('/cluster/mongo/connect', payload);
  return data;
};

export const fetchMongoState = async () => {
  const { data } = await client.get('/cluster/mongo/current');
  return data;
};

export const insertMongoDocument = async (payload) => {
  const { data } = await client.post('/cluster/mongo/insert', payload);
  return data;
};

export const fetchMongoDocuments = async (limit = 20) => {
  const { data } = await client.get('/cluster/mongo/documents', { params: { limit } });
  return data;
};
