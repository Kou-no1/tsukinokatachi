// Both the service worker and the local server serve the same MP4 byte ranges.
function videoRange(size, range) {
  const headers = {
    'Content-Type': 'video/mp4',
    'Accept-Ranges': 'bytes',
    'Content-Length': String(size)
  };
  // A server can send the whole representation for an unsupported unit or multipart range.
  if (!range || !/^bytes=/i.test(range) || range.includes(',')) {
    return {status: 200, start: 0, end: size, headers};
  }
  const match = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
  if (match && (match[1] || match[2])) {
    const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
    // end is exclusive for Blob.slice and Buffer.subarray.
    const end = match[1] && match[2] ? Math.min(size, Number(match[2]) + 1) : size;
    if (start < end) {
      headers['Content-Range'] = 'bytes ' + start + '-' + (end - 1) + '/' + size;
      headers['Content-Length'] = String(end - start);
      return {status: 206, start, end, headers};
    }
  }
  headers['Content-Range'] = 'bytes */' + size;
  headers['Content-Length'] = '0';
  return {status: 416, start: 0, end: 0, headers};
}

if (typeof module !== 'undefined') module.exports = videoRange;
