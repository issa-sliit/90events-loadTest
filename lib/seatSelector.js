export function selectSeats(availability, count = 1) {
  if (!availability) {
    return [];
  }

  const candidates = [];
  const seatList = availability.seatMap || availability.seats || availability.items || availability.rows || [];

  if (Array.isArray(seatList)) {
    seatList.forEach(item => {
      const status = item.status || '';
      const isAvailable = (item.available ?? item.isAvailable) || String(status).toLowerCase() === 'available';
      const seatId = item.ticketId || item.ticket_id || item.id || item.seatId || item.code || item.label;
      if (isAvailable && seatId) {
        candidates.push({ ticketId: item.ticketId || item.ticket_id || seatId, seatId, label: item.label || item.code || seatId });
      }
    });
  }

  if (candidates.length === 0 && Array.isArray(availability.rows)) {
    availability.rows.forEach(row => {
      (row.seats || []).forEach(seat => {
        const status = seat.status || '';
        const seatId = seat.ticketId || seat.ticket_id || seat.id || seat.seatId || seat.code || seat.label;
        const isAvailable = (seat.available ?? seat.isAvailable) || String(status).toLowerCase() === 'available';
        if (isAvailable && seatId) {
          candidates.push({ ticketId: seat.ticketId || seat.ticket_id || seatId, seatId, label: seat.label || seat.code || seatId });
        }
      });
    });
  }

  if (candidates.length === 0) {
    // Attempt a deep scan for seat-like items (ticketId, seatId, label)
    const found = [];
    function scan(obj) {
      if (!obj || typeof obj !== 'object') return;
      if (Array.isArray(obj)) {
        obj.forEach(item => scan(item));
        return;
      }
      // object: check if looks like a seat
      const keys = Object.keys(obj);
      if (keys.includes('ticketId') || keys.includes('seatId') || keys.includes('label')) {
        found.push(obj);
      }
      keys.forEach(k => scan(obj[k]));
    }
    scan(availability);
    if (found.length > 0) {
      found.forEach(item => {
        const status = item.status || '';
        const isAvailable = (item.available ?? item.isAvailable) || String(status).toLowerCase() === 'available';
        const seatId = item.ticketId || item.ticket_id || item.id || item.seatId || item.code || item.label;
        if (isAvailable && seatId) candidates.push({ ticketId: item.ticketId || item.ticket_id || seatId, seatId, label: item.label || item.code || seatId });
      });
    }

    if (candidates.length === 0) {
      return Array.from({ length: count }, (_, index) => ({ seatId: `A${index + 1}`, label: `A${index + 1}` }));
    }
  }

  const selected = [];
  while (selected.length < count && candidates.length > 0) {
    const index = Math.floor(Math.random() * candidates.length);
    selected.push(candidates.splice(index, 1)[0]);
  }

  return selected;
}
