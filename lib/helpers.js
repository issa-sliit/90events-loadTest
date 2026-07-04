import { API_HEADERS, REQUEST_TIMEOUT } from '../config/config.js';

export function parseCSV(data) {
  const lines = data.trim().split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const headers = lines.shift().split(',').map(header => header.trim());
  return lines.map(line => {
    const values = line.split(',').map(value => value.trim());
    return headers.reduce((row, header, index) => {
      row[header] = values[index] || '';
      return row;
    }, {});
  });
}

export function buildJsonHeaders(token) {
  const headers = Object.assign({}, API_HEADERS);
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return {
    headers,
    timeout: `${REQUEST_TIMEOUT}ms`
  };
}

export function safeJson(response) {
  try {
    return response.json();
  } catch (error) {
    return null;
  }
}

export function getRandomItem(array) {
  if (!Array.isArray(array) || array.length === 0) {
    return null;
  }
  return array[Math.floor(Math.random() * array.length)];
}
