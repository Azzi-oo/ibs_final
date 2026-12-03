function loopbackUrl(value) {
  const url = value.replace(/\/$/, '');
  if (!/^http:\/\/(?:127\.0\.0\.1|localhost)(?::[0-9]{1,5})?$/.test(url)) {
    throw new Error('Only local loopback HTTP origins are supported');
  }
  return url;
}

export const mainUrl = loopbackUrl(__ENV.AOS_MAIN_URL || 'http://127.0.0.1:8080');
export const accountUrl = loopbackUrl(__ENV.AOS_ACCOUNT_URL || 'http://127.0.0.1:8081');
