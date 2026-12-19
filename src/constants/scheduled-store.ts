import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

export interface ScheduledBooking {
  id: string;
  pickup: string;
  destination: string;
  date: string;
  time: string;
  passengerType: string;
  fare?: string;
  createdAt: string;
  pickupLat?: number;
  pickupLng?: number;
  destLat?: number;
  destLng?: number;
}

const STORAGE_KEY = 'swift_scheduled_bookings_v1';

export let sharedScheduledBookings: ScheduledBooking[] = [];

async function readFromStorage(): Promise<ScheduledBooking[]> {
  try {
    const raw =
      Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage
        ? window.localStorage.getItem(STORAGE_KEY)
        : await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeToStorage(items: ScheduledBooking[]): Promise<void> {
  try {
    const serialized = JSON.stringify(items);
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, serialized);
    } else {
      await AsyncStorage.setItem(STORAGE_KEY, serialized);
    }
  } catch {
    // Ignore storage write errors
  }
}

export async function loadScheduledBookings(): Promise<ScheduledBooking[]> {
  const stored = await readFromStorage();
  sharedScheduledBookings = stored;
  return stored;
}

export async function addScheduledBooking(
  booking: Omit<ScheduledBooking, 'id' | 'createdAt'>
): Promise<ScheduledBooking> {
  const existing = await readFromStorage();
  const newBooking: ScheduledBooking = {
    ...booking,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
  };
  const updated = [newBooking, ...existing];
  sharedScheduledBookings = updated;
  await writeToStorage(updated);
  return newBooking;
}

export async function removeScheduledBooking(id: string): Promise<ScheduledBooking[]> {
  const existing = await readFromStorage();
  const updated = existing.filter((b) => b.id !== id);
  sharedScheduledBookings = updated;
  await writeToStorage(updated);
  return updated;
}
