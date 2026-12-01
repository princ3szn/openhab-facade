'use client';
import { Suspense, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useHome } from '@/components/HomeProvider';
import { RoomPanel } from '@/components/RoomPanel';
import { useWide } from '@/components/useWide';

function View() {
  const { id } = useParams<{ id: string }>();
  const { home } = useHome();
  const wide = useWide();
  const router = useRouter();
  const params = useSearchParams();
  // On wide screens a room lives beside the room list, so old and shared links lead there.
  useEffect(() => {
    if (!wide || !id) return;
    const q = new URLSearchParams(params.toString());
    q.set('room', id);
    router.replace(`/home?${q.toString()}`, { scroll: false });
  }, [wide, id, params, router]);
  if (!home || wide) return <p className="mute pad">Opening your home...</p>;
  const room = home.rooms.find((r) => r.id === id);
  if (!room) return <p className="pad">That room is not here. <Link href="/home">Back to Home</Link></p>;
  return <RoomPanel room={room} back />;
}

export default function Page() { return <Suspense><View /></Suspense>; }
