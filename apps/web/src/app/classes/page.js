'use client'

import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import toast, { Toaster } from 'react-hot-toast';
import { Edit, Trash2, Check, X } from 'lucide-react';
import Pagination from '@/components/Pagination';
import SearchBar from '@/components/SearchBar';
import Loading from '@/components/Loading';
import ContentHeader from '@/components/ContentHeader';
import ClassModal from '@/app/classes/ClassModal';

const API_URL = `${process.env.NEXT_PUBLIC_API_BASE_URL}/classes/`;

export default function ClassesPage() {
  const { user, loading: authLoading, profile } = useAuth();
  const router = useRouter();

  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [timeSlots, setTimeSlots] = useState([]);

  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({ name: '', subjects: [], timeSlots: [] });
  const [editId, setEditId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const [page, setPage] = useState(1);
  const [pageSize] = useState(25);
  const [totalPages, setTotalPages] = useState(1);

  const isAdmin = useMemo(() => profile?.role === 'Admin', [profile]);

  const toId = (v) => {
    // handles values like { _id }, strings, ObjectIds, or nested subjectId/slotId objects
    if (v == null) return '';
    if (typeof v === 'object') return String(v.id ?? v);
    return String(v);
  };


  // Fetch all subjects and time slots for the current org
  const fetchOptions = useCallback(async () => {
    try {
      setLoading(true);
      const base = process.env.NEXT_PUBLIC_API_BASE_URL;

      const [subjectsRes, timeSlotsRes] = await Promise.all([
        api.get(`${base}/subjects/options/`),
        api.get(`${base}/time-slots/options/`),
      ]);

      setSubjects(subjectsRes.data || []);
      setTimeSlots(timeSlotsRes.data || []);
    } catch (err) {
      const message =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        'Failed to fetch subjects or time slots';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);


  // Fetch classes with pagination and search
  const fetchClasses = useCallback(async () => {
    try {
      setLoading(true);

      const { data } = await api.get(API_URL, {
        params: {
          page,
          page_size: pageSize,
          search: searchTerm.trim() || undefined,
          ordering: 'name',
        },
      });

      // DRF pagination typically returns: { count, next, previous, results }
      const results = Array.isArray(data?.results) ? data.results : data?.data || [];
      const count = typeof data?.count === 'number' ? data.count : data?.total || results.length;

      setClasses(results);
      setTotalPages(Math.max(1, Math.ceil((count || 0) / pageSize)));
    } catch (err) {
      const message = err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        'Failed to fetch classes';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, searchTerm]);

  // For loading options once
  const didLoadOptions = useRef(false);

  // Check if logged in
  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      router.replace('/login');
      return;
    }

    if (didLoadOptions.current) return;
    didLoadOptions.current = true;

    fetchOptions();
  }, [authLoading, user, router, fetchOptions]);


  // Check if logged in
  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      router.replace('/login');
      return;
    }

    fetchClasses();
  }, [authLoading, user, page, pageSize, searchTerm, fetchClasses, router]);


  const openModal = (classObj = null) => {
    if (classObj) {
      // subjects/timeSlots come already ordered by API
      const subjectIds = Array.from(
        new Set(
          (classObj.subjects || [])
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
            .map((s) => toId(s.subject?.id ?? s))
        )
      );

      const timeSlotIds = Array.from(
        new Set(
          (classObj.timeSlots || [])
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
            .map((t) =>
              toId(t.timeSlot?.id || t)
            )
        )
      );

      setForm({
        name: classObj.name || '',
        subjects: subjectIds,
        timeSlots: timeSlotIds,
      });
      setEditId(classObj.id);
    } else {
      setForm({ name: '', subjects: [], timeSlots: [] });
      setEditId(null);
    }

    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditId(null);
    setForm({ name: '', subjects: [], timeSlots: [] });
  };

  // Add/Edit submit
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.name || !form.subjects.length || !form.timeSlots.length) {
      toast.error('Please fill all required fields.');
      return;
    }

    try {
      const payload = {
        name: form.name,
        subjects_write: form.subjects.map((subjectId, idx) => ({ subjectId, order: idx + 1 })),
        time_slots_write: form.timeSlots.map((timeSlotId, idx) => ({ timeSlotId, order: idx + 1 })),
      };

      if (editId) {
        await api.put(`${API_URL}${editId}/`, payload)
      } else {
        await api.post(API_URL, payload);
      }

      closeModal();
      await fetchClasses();
      toast.success(`Class ${editId ? 'updated' : 'created'} successfully!`);
    } catch (err) {
      const data = err?.response?.data;
      const firstField = data && typeof data === 'object' ? Object.keys(data)[0] : null;
      const firstError = firstField && Array.isArray(data[firstField]) ? data[firstField][0] : null;

      const message = firstError || data?.detail || data?.message || err?.message || 'Action failed';
      toast.error(message);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this class?')) return;

    try {
      await api.delete(`${API_URL}${id}/`);
      await fetchClasses();
      toast.success('Class deleted successfully!');
    } catch (err) {
      const message =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        'Delete failed';
      toast.error(message);
    }
  };

  function BoolIcon({ value, onClick, clickable }) {
    if (clickable) {
      return (
        <span onClick={onClick} className="cursor-pointer">
          {value === true ? (
            <Check className="text-green-500 w-5 h-5 inline" />
          ) : (
            <X className="text-red-500 w-5 h-5 inline" />
          )}
        </span>
      );
    }

    if (value === true) return <Check className="text-green-500 w-5 h-5 inline" />;
    if (value === false) return <X className="text-red-500 w-5 h-5 inline" />;
    return <span>-</span>;
  }

  const handleToggleActive = async (classObj) => {
    if (!isAdmin) return;

    const confirmMsg = `Are you sure you want to mark this class as ${classObj.is_active ? 'inactive' : 'active'}?`;
    if (window.confirm(confirmMsg)) {
      try {
        await api.patch(`${API_URL}${classObj.id}/`, { is_active: !classObj.is_active });
        toast.success(`Class marked as ${!classObj.is_active ? 'active' : 'inactive'}.`);
        await fetchClasses();
      } catch (err) {
        const message =
          err?.response?.data?.detail ||
          err?.response?.data?.message ||
          err?.message ||
          "Update failed";
        toast.error(message);
      }
    }
  };


  return (
    <div className="min-h-screen p-6 bg-gray-100">
      <Toaster position="top-right" />
      <Loading loading={loading} />

      <div>
        <ContentHeader
          title="Classes"
          isAdmin={isAdmin}
          openModal={isAdmin ? openModal : undefined}
          buttonText="Add New Class"
        />

        <SearchBar
          searchInput={searchInput}
          setSearchInput={setSearchInput}
          setPage={setPage}
          setSearchTerm={setSearchTerm}
          placeHolders="subject, classes"
        />

        <section className="bg-white rounded shadow p-4">
          <h3 className="text-lg font-semibold mb-4">All Classes</h3>

          {classes.length === 0 ? (
            <p className="text-gray-500">No Classes found.</p>
          ) : (
            <table className="min-w-full">
              <thead>
                <tr className="text-left border-b">
                  <th className="py-2 px-3">Name</th>
                  <th className="py-2 px-3">Subjects</th>
                  <th className="py-2 px-3">Time Slots</th>
                  <th className="py-2 px-3">Active ?</th>
                  {isAdmin && <th className="py-2 px-3">Actions</th>}
                </tr>
              </thead>

              <tbody>
                {classes.map((mClass) => (
                  <tr key={mClass.id} className="border-t">
                    <td className="py-2 w-50 px-3">{mClass.name}</td>

                    <td className="py-2 px-3 w-200 align-top">
                      <div className="flex flex-wrap gap-2">
                        {(mClass.subjects ?? []).map((s, idx) =>
                          s.subject ? (
                            <span
                              key={s.subject.id ?? idx}
                              className="inline-block px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-semibold shadow"
                            >
                              {s.subject.name}
                            </span>
                          ) : null
                        )}
                      </div>
                    </td>

                    <td className="py-2 px-3 w-100 align-top">
                      <div className="flex flex-wrap gap-2">
                        {(mClass.timeSlots ?? []).map((t, idx) =>
                          t.timeSlot ? (
                            <span
                              key={t.timeSlot.id ?? idx}
                              className="inline-block px-3 py-1 rounded-full bg-green-100 text-green-700 text-xs font-semibold shadow"
                            >
                              {t.timeSlot.slot}
                            </span>
                          ) : null
                        )}
                      </div>
                    </td>

                    <td className="py-2 px-3">
                      <BoolIcon
                        value={mClass.is_active}
                        clickable={isAdmin}
                        onClick={() => handleToggleActive(mClass)}
                      />
                    </td>

                    {isAdmin && (
                      <td className="py-2 px-3 flex gap-4">
                        <button
                          onClick={() => openModal(mClass)}
                          className="text-blue-600 hover:text-blue-800 cursor-pointer"
                          title="Edit"
                        >
                          <Edit size={18} />
                        </button>

                        <button
                          onClick={() => handleDelete(mClass.id)}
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
        <ClassModal
          editId={editId}
          handleSubmit={handleSubmit}
          form={form}
          setForm={setForm}
          closeModal={closeModal}
          subjects={subjects}
          timeSlots={timeSlots}
        />
      )}
    </div>
  );
}
