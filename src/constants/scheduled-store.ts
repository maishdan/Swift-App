export interface ScheduledBooking {
  id: string;
  pickup: string;
  destination: string;
  date: string;
  time: string;
  passengerType: string;
  fare?: string;
  createdAt: string;
}

export let sharedScheduledBookings: ScheduledBooking[] = [
  {
    id: 'b-1',
    pickup: 'Kisii University Main Campus',
    destination: 'Kisii Town CBD',
    date: 'Tomorrow',
    time: '10:00 AM',
    passengerType: 'For me',
    fare: 'Ksh 350.00',
    createdAt: 'Today',
  },
];

export function addScheduledBooking(booking: Omit<ScheduledBooking, 'id' | 'createdAt'>) {
  const newBooking: ScheduledBooking = {
    ...booking,
    id: String(Date.now()),
    createdAt: new Date().toLocaleDateString(),
  };
  sharedScheduledBookings = [newBooking, ...sharedScheduledBookings];
  return newBooking;
}

export function removeScheduledBooking(id: string) {
  sharedScheduledBookings = sharedScheduledBookings.filter((b) => b.id !== id);
}
