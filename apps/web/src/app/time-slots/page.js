'use client'

import { useEffect, useState, useCallback, useMemo } from 'react';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import toast, { Toaster } from 'react-hot-toast';
import { Edit, Trash2 } from 'lucide-react';
import Pagination from '@/components/Pagination';
import SearchBar from '@/components/SearchBar';
import Loading from '@/components/Loading';
import ContentHeader from '@/components/ContentHeader';
import TimeSlotModal from '@/app/time-slots/TimeSlotModal';

const API_URL = `${process.env.NEXT_PUBLIC_API_BASE_URL}/time-slots/`;

export default function TimeSlotsPage() {
  const { user, loading: authLoading, profile } = useAuth();
  const router = useRouter();

  const [timeSlots, setTimeSlots] = useState([]);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({ slot: '', classes: '' });
  const [editId, setEditId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const [page, setPage] = useState(1);
  const [pageSize] = useState(25);
  const [totalPages, setTotalPages] = useState(1);

  // Permissions: IsAdminOrTeacherReadOnly -> Admin can write, Teacher read-only.
  const isAdmin = useMemo(() => profile?.role === 'Admin', [profile]);

  const fetchTimeSlots = useCallback(async () => {
    try {
      setLoading(true);

      const { data } = await api.get(API_URL, {
        params: {
          page,
          page_size: pageSize,
          search: searchTerm.trim() || undefined,
        }
      });

      // DRF pagination typically returns: { count, next, previous, results }
      const results = Array.isArray(data?.results) ? data.results : data?.data || [];
      const count = typeof data?.count === 'number' ? data.count : data?.total || results.length;

      setTimeSlots(results);
      setTotalPages(Math.max(1, Math.ceil((count || 0) / pageSize)));
    } catch (err) {
      const message =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        'Failed to fetch subjects';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, searchTerm]);

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      router.replace('/login');
      return;
    }

    fetchTimeSlots();

  }, [authLoading, user, page, pageSize, searchTerm, fetchTimeSlots, router]);

  const openModal = (timeSlot = null) => {
    if (timeSlot) {
      setForm({ slot: timeSlot.slot, classes: timeSlot.classes });
      setEditId(timeSlot.id);
    } else {
      setForm({ slot: '', classes: '' });
      setEditId(null);
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditId(null);
    setForm({ slot: '', classes: '' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { slot, classes } = form;

    if (!slot || !classes) {
      toast.error('Please fill in both slot and classes.');
      return;
    }

    try {
      const payload = { slot, classes };

      if (editId) {
        await api.put(`${API_URL}${editId}/`, payload);
      } else {
        await api.post(API_URL, payload);
      }

      closeModal()
      await fetchTimeSlots();
      toast.success(`Time slot ${editId ? 'updated' : 'created'} successfully!`);
    } catch (err) {
      // DRF ValidationError shape: { field: ["error"] } or {"non_field_errors": [...]}
      const data = err?.response?.data;
      const firstField = data && typeof data === 'object' ? Object.keys(data)[0] : null;
      const firstError =
        firstField && Array.isArray(data[firstField]) ? data[firstField][0] : null;

      const message =
        firstError ||
        data?.detail ||
        data?.message ||
        err?.message ||
        'Action failed';
      toast.error(message);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this time slot?')) return;

    try {
      await api.delete(`${API_URL}${id}/`);
      await fetchTimeSlots();
      setTimeSlots(prev => prev.filter(ts => ts.id !== id));
      toast.success('Time slot deleted successfully!');
    } catch (err) {
      const message =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        'Delete failed';
      toast.error(message);
    }
  };

  return (
    <div className="min-h-screen p-6 bg-gray-100">
      <Toaster position="top-right" />
      <Loading loading={loading} />

      <div>
        <ContentHeader
          title="Time Slots"
          isAdmin={isAdmin}
          openModal={isAdmin ? openModal : undefined}
          buttonText="Add New Slot"
        />

        <SearchBar
          searchInput={searchInput}
          setSearchInput={setSearchInput}
          setPage={setPage}
          setSearchTerm={setSearchTerm}
          placeHolders="time slots, classes"
        />

        <section className="bg-white rounded shadow p-4">
          <h3 className="text-lg font-semibold mb-4">All Time Slots</h3>

          {timeSlots.length === 0 ? (
            <p className="text-gray-500">No time slots found.</p>
          ) : (
            <table className="min-w-full">
              <thead>
                <tr className="text-left border-b">
                  <th className="py-2 px-3">Time Slot</th>
                  <th className="py-2 px-3">Classes</th>
                  {isAdmin && <th className="py-2 px-3">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {timeSlots.map((timeSlot) => (
                  <tr key={timeSlot.id} className="border-t">
                    <td className="py-2 px-3">{timeSlot.slot}</td>
                    <td className="py-2 px-3">{timeSlot.classes}</td>
                    {isAdmin && (
                      <td className="py-2 px-3 flex gap-4">
                        <button
                          onClick={() => openModal(timeSlot)}
                          className="text-blue-600 hover:text-blue-800 cursor-pointer"
                          title="Edit"
                        >
                          <Edit size={18} />
                        </button>
                        <button
                          onClick={() => handleDelete(timeSlot.id)}
                          className="text-red-600 hover:text-red-800 cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 size={18} />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <Pagination page={page} setPage={setPage} totalPages={totalPages} />
        </section>
      </div>

      {isModalOpen && (
        <TimeSlotModal
          editId={editId}
          handleSubmit={handleSubmit}
          form={form}
          setForm={setForm}
          closeModal={closeModal}
        />
      )}

    </div>
  );
}
