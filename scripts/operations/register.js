import { randomBytes } from 'k6/crypto';
import exec from 'k6/execution';
import { transaction, jsonRequest } from '../transactions.js';
import { accountUrl } from '../settings.js';

export const name = '_UC03_Регистрация_и_вход';
const account = accountUrl + '/accountservice/accountrest/api/v1';

function makeCredentials() {
  const nonce = Array.from(new Uint8Array(randomBytes(5)), (value) =>
    value.toString(16).padStart(2, '0')).join('');
  const username = 'lt' + nonce + exec.scenario.iterationInTest.toString(36);
  return { username, password: 'Aa1' + nonce.slice(0, 7), email: username + '@example.test' };
}

export function register(accountData) {
  return transaction(name, () => {
    const credentials = makeCredentials();
    let userId;
    const created = transaction('UC03_01_Создание_аккаунта', () => {
      const response = jsonRequest('POST /register', 'POST', account + '/register', {
        ...accountData,
        loginName: credentials.username,
        password: credentials.password,
        email: credentials.email,
      })?.response;
      userId = response?.userId;
      return response?.success === true && Number.isInteger(userId) && userId > 0;
    });
    if (!created) return false;

    let token;
    const loggedIn = transaction('UC03_02_Вход', () => {
      const response = jsonRequest('POST /login', 'POST', account + '/login', {
        loginUser: credentials.username,
        loginPassword: credentials.password,
        email: credentials.email,
      })?.statusMessage;
      token = response?.token;
      return response?.success === true && response.userId === userId && typeof token === 'string' && token.length > 0;
    });
    if (!loggedIn) return false;

    return transaction('UC03_03_Выход', () => {
      const response = jsonRequest('POST /logout', 'POST', account + '/logout', { accountId: userId, token });
      return response?.response?.success === true || response?.statusMessage?.success === true;
    });
  });
}
