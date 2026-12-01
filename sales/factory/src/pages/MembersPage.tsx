import React, { FormEvent, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Eye, Loader2, Plus, Trash2, Users, X } from "lucide-react";
import { FactoryLayout } from "../components/layout/FactoryLayout";
import { factoryApi } from "../services/factoryApi";
import { ProfileAvatar } from "../components/common/ProfileAvatar";
import { Modal } from "../components/common/Modal";
import { useToast } from "../context/ToastContext";
import {
  AnyRow,
  Card,
  Heading,
  PageNav,
  SearchBox,
  Status,
  Table,
  date,
  finiteNumber,
  titleCase,
  usePage,
} from "../components/factory/portalShared";

export const MemberDetails = ({
  member,
  onClose,
}: {
  member?: AnyRow;
  onClose: () => void;
}) => {
  useEffect(() => {
    if (!member) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [member, onClose]);

  if (!member) return null;
  const latestAttendance = member.attendance?.[0];

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] grid place-items-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm"
      onMouseDown={onClose}
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="member-details-title"
        onMouseDown={(event) => event.stopPropagation()}
        className="my-6 w-full max-w-2xl overflow-hidden rounded-3xl border border-slate-200 !bg-white bg-white text-slate-900 shadow-2xl"
      >
        <header className="flex items-start justify-between bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-5 text-white">
          <div className="flex items-center gap-4">
            <ProfileAvatar
              src={member.profileImage}
              name={member.name}
              className="h-14 w-14 rounded-2xl ring-2 ring-white/30"
            />
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-100">
                Factory member
              </p>
              <h3 id="member-details-title" className="mt-1 text-xl font-black">
                {member.name}
              </h3>
              <p className="text-sm text-indigo-100">{member.employeeId}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close member details"
            className="rounded-xl bg-white/15 p-2 hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="space-y-5 p-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Department", member.department],
              ["Status", titleCase(member.status)],
              ["Workload", `${finiteNumber(member.workload)} tasks`],
              ["Phone", member.phone || "Not provided"],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-slate-50 p-4">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  {label}
                </p>
                <p className="mt-1.5 text-sm font-bold text-slate-900">
                  {value}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200 p-5">
            <div className="flex items-center justify-between">
              <h4 className="font-extrabold text-slate-900">
                Current assignment
              </h4>
              <Status value={member.status} />
            </div>
            <p className="mt-3 text-sm text-slate-600">
              {member.currentTask || "No task is currently assigned."}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 p-5">
            <h4 className="font-extrabold text-slate-900">Latest attendance</h4>
            {latestAttendance ? (
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                {[
                  ["Date", date(latestAttendance.date)],
                  [
                    "Punch in",
                    latestAttendance.punchInAt
                      ? new Date(
                          latestAttendance.punchInAt,
                        ).toLocaleTimeString()
                      : "—",
                  ],
                  [
                    "Punch out",
                    latestAttendance.punchOutAt
                      ? new Date(
                          latestAttendance.punchOutAt,
                        ).toLocaleTimeString()
                      : "—",
                  ],
                  [
                    "Break",
                    `${finiteNumber(latestAttendance.breakMinutes)} min`,
                  ],
                ].map(([label, value]) => (
                  <div key={label}>
                    <p className="text-xs text-slate-400">{label}</p>
                    <b className="text-slate-800">{value}</b>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-400">
                No attendance record available.
              </p>
            )}
          </div>

          <div className="flex justify-end">
            <button
              onClick={onClose}
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
            >
              Close
            </button>
          </div>
        </div>
      </section>
    </div>,
    document.body,
  );
};

export const MembersContent = () => {
  const page = usePage(factoryApi.members);
  const { showToast } = useToast();
  const [selectedMember, setSelectedMember] = useState<AnyRow>();
  const [memberToDelete, setMemberToDelete] = useState<AnyRow>();
  const [showCreateMember, setShowCreateMember] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [memberForm, setMemberForm] = useState({
    name: "",
    employeeId: "",
    department: "Production",
    phone: "",
    profileImage: "",
    currentTask: "",
    status: "OFF_SHIFT",
  });
  const [deleting, setDeleting] = useState(false);
  const deleteInFlight = useRef(false);

  const attendance = async (id: string, action: string) => {
    await factoryApi.attendance(id, action);
    showToast("Attendance recorded", titleCase(action), "success");
    void page.refresh();
  };

  const confirmDelete = async () => {
    if (!memberToDelete || deleteInFlight.current) return;
    deleteInFlight.current = true;
    setDeleting(true);
    const member = memberToDelete;
    try {
      await factoryApi.deleteMember(member.id);
      page.removeItem(member.id);
      if (selectedMember?.id === member.id) setSelectedMember(undefined);
      if (page.data.items.length === 1 && page.page > 1)
        page.setPage(page.page - 1);
      setMemberToDelete(undefined);
      showToast(
        "Member deleted",
        member.name + " was deleted successfully.",
        "success",
      );
    } catch {
      showToast(
        "Delete failed",
        "Unable to delete factory member. Please try again.",
        "error",
      );
    } finally {
      deleteInFlight.current = false;
      setDeleting(false);
    }
  };

  const closeCreate = () => {
    if (creating) return;
    setShowCreateMember(false);
    setCreateError("");
  };

  const create = async (event: FormEvent) => {
    event.preventDefault();
    const name = memberForm.name.trim();
    const employeeId = memberForm.employeeId.trim();
    const department = memberForm.department.trim();
    if (name.length < 2 || employeeId.length < 2 || department.length < 2) {
      setCreateError(
        "Name, employee ID and department must contain at least 2 characters.",
      );
      return;
    }
    setCreating(true);
    setCreateError("");
    try {
      await factoryApi.createMember({
        ...memberForm,
        name,
        employeeId,
        department,
        phone: memberForm.phone.trim() || undefined,
        profileImage: memberForm.profileImage.trim() || undefined,
        currentTask: memberForm.currentTask.trim() || undefined,
      });
      setShowCreateMember(false);
      setMemberForm({
        name: "",
        employeeId: "",
        department: "Production",
        phone: "",
        profileImage: "",
        currentTask: "",
        status: "OFF_SHIFT",
      });
      showToast(
        "Member added",
        "Factory member was added successfully.",
        "success",
      );
      await page.refresh();
    } catch (error) {
      setCreateError(
        error instanceof Error
          ? error.message
          : "Unable to add factory member. Please try again.",
      );
    } finally {
      setCreating(false);
    }
  };

  const inputClass =
    "min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";

  const field = (label: string, control: React.ReactNode, required = false) => (
    <label className="block">
      <span className="mb-1.5 block text-xs font-extrabold uppercase tracking-wide text-slate-800">
        {label}
        {required && <span className="text-rose-600"> *</span>}
      </span>
      {control}
    </label>
  );

  return (
    <div className="space-y-5">
      <Heading
        icon={Users}
        title="Factory Members"
        subtitle="People, attendance, assignments and current workload"
        action={
          <div className="flex gap-2">
            <SearchBox value={page.search} onChange={page.setSearch} />
            <button
              onClick={() => setShowCreateMember(true)}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white shadow-sm shadow-indigo-200 hover:bg-indigo-700 active:scale-95 transition-all"
            >
              Add member
            </button>
          </div>
        }
      />
      <Card>
        <Table
          loading={page.loading}
          rows={page.data.items}
          columns={[
            [
              "Member",
              (r) => (
                <div className="flex items-center gap-3">
                  <ProfileAvatar
                    src={r.profileImage}
                    name={r.name}
                    className="h-9 w-9 rounded-full"
                  />
                  <div>
                    <b>{r.name}</b>
                    <p className="text-xs text-slate-500">{r.employeeId}</p>
                  </div>
                </div>
              ),
            ],
            ["Department", (r) => r.department],
            ["Current task", (r) => r.currentTask || "Unassigned"],
            ["Workload", (r) => r.workload],
            ["Status", (r) => <Status value={r.status} />],
            [
              "Attendance",
              (r) => (
                <div className="flex flex-wrap gap-1">
                  {[
                    ["PUNCH_IN", "In"],
                    ["BREAK_START", "Break"],
                    ["BREAK_END", "Resume"],
                    ["PUNCH_OUT", "Out"],
                  ].map(([a, l]) => (
                    <button
                      key={a}
                      onClick={() => void attendance(r.id, a)}
                      className="rounded border px-2 py-1 text-[10px] font-bold hover:bg-slate-50 active:scale-95 transition-all"
                    >
                      {l}
                    </button>
                  ))}
                </div>
              ),
            ],
            [
              "Action",
              (r) => (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setSelectedMember(r)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-300 bg-white px-2.5 py-1.5 text-xs font-bold text-cyan-800 hover:bg-cyan-50"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => setMemberToDelete(r)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              ),
            ],
          ]}
        />
        <PageNav
          page={page.page}
          pages={page.data.pagination.pages}
          onPage={page.setPage}
        />
      </Card>

      <Modal
        isOpen={showCreateMember}
        onClose={closeCreate}
        title="Add Factory Member"
        maxWidth="lg"
      >
        <form onSubmit={create} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            {field(
              "Member name",
              <input
                autoFocus
                required
                minLength={2}
                value={memberForm.name}
                onChange={(event) =>
                  setMemberForm((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                placeholder="e.g. Kasun Perera"
                className={inputClass}
              />,
              true,
            )}
            {field(
              "Employee ID",
              <input
                required
                minLength={2}
                value={memberForm.employeeId}
                onChange={(event) =>
                  setMemberForm((current) => ({
                    ...current,
                    employeeId: event.target.value.toUpperCase(),
                  }))
                }
                placeholder="e.g. FM-001"
                className={inputClass}
              />,
              true,
            )}
            {field(
              "Department",
              <input
                required
                minLength={2}
                value={memberForm.department}
                onChange={(event) =>
                  setMemberForm((current) => ({
                    ...current,
                    department: event.target.value,
                  }))
                }
                placeholder="e.g. Production"
                className={inputClass}
              />,
              true,
            )}
            {field(
              "Phone number",
              <input
                type="tel"
                value={memberForm.phone}
                onChange={(event) =>
                  setMemberForm((current) => ({
                    ...current,
                    phone: event.target.value,
                  }))
                }
                placeholder="e.g. +94 77 123 4567"
                className={inputClass}
              />,
            )}
            {field(
              "Status",
              <select
                value={memberForm.status}
                onChange={(event) =>
                  setMemberForm((current) => ({
                    ...current,
                    status: event.target.value,
                  }))
                }
                className={inputClass}
              >
                <option value="OFF_SHIFT">Off shift</option>
                <option value="WORKING">Working</option>
                <option value="ON_BREAK">On break</option>
              </select>,
            )}
            {field(
              "Profile image URL",
              <input
                type="url"
                value={memberForm.profileImage}
                onChange={(event) =>
                  setMemberForm((current) => ({
                    ...current,
                    profileImage: event.target.value,
                  }))
                }
                placeholder="https://…"
                className={inputClass}
              />,
            )}
            <div className="sm:col-span-2">
              {field(
                "Current task",
                <textarea
                  value={memberForm.currentTask}
                  onChange={(event) =>
                    setMemberForm((current) => ({
                      ...current,
                      currentTask: event.target.value,
                    }))
                  }
                  maxLength={300}
                  placeholder="Optional current assignment"
                  className={`${inputClass} min-h-24 resize-y py-3`}
                />,
              )}
            </div>
          </div>

          {createError && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-700"
            >
              {createError}
            </p>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={creating}
              onClick={closeCreate}
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-5 text-sm font-extrabold text-slate-700 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 text-sm font-extrabold text-white shadow-lg disabled:opacity-60"
            >
              {creating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving…
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Save Member
                </>
              )}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(memberToDelete)}
        onClose={() => {
          if (!deleteInFlight.current) setMemberToDelete(undefined);
        }}
        title="Delete Factory Member?"
        maxWidth="sm"
      >
        <div className="space-y-5">
          <p className="rounded-xl border border-rose-200 bg-rose-50/80 p-4 text-sm font-medium leading-6 text-slate-700">
            Are you sure you want to delete{" "}
            <strong>{memberToDelete?.name}</strong>? This action cannot be
            undone.
          </p>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={deleting}
              onClick={() => setMemberToDelete(undefined)}
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-5 text-sm font-extrabold text-slate-700 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void confirmDelete()}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 text-sm font-extrabold text-white hover:bg-rose-500 disabled:opacity-60"
            >
              <Trash2 className="h-4 w-4" />
              {deleting ? "Deleting..." : "Delete Member"}
            </button>
          </div>
        </div>
      </Modal>

      <MemberDetails
        member={selectedMember}
        onClose={() => setSelectedMember(undefined)}
      />
    </div>
  );
};

export const MembersPage = () => {
  return (
    <FactoryLayout>
      <MembersContent />
    </FactoryLayout>
  );
};

export default MembersPage;
