// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  CheckCircle2,
  Eye,
  KeyRound,
  LoaderCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";

import PageReveal from "../components/ui/PageReveal";
import EmployeeForm from "../components/farm-users/EmployeeForm";
import { farmUsersApi } from "../services/farmUsersApi";
import useSelectedArea from "../hooks/useSelectedArea";

const ROLES = ["FarmManager", "FarmStaff"];

function assignedAreaId(user) {
  if (user?.role === "FarmManager") {
    const areaIds = user.farmingAreaIds || [];
    if (areaIds.length > 0) {
      return areaIds.length === 1 ? areaIds[0] : null;
    }
  }

  return user?.farmingAreaId || null;
}

function managesArea(user, areaId) {
  return Boolean(
    areaId &&
      (user.farmingAreaId === areaId ||
        (user.farmingAreaIds || []).includes(areaId))
  );
}

const buttonSecondary =
  "inline-flex items-center justify-center gap-1.5 " +
  "rounded-lg border border-[#dcebe8] bg-[#edf6f3] " +
  "px-3 py-2 text-xs font-medium text-[#244b60] " +
  "transition-colors hover:border-[#147e75]/25 " +
  "hover:bg-[#147e75]/10 hover:text-[#147e75] " +
  "disabled:cursor-not-allowed disabled:opacity-40";

const cardClass =
  "rounded-2xl border border-[#dcebe8]/[0.08] " +
  "bg-[#f7fbfa] shadow-[0_12px_36px_rgba(0,0,0,0.12)]";

function MetricCard({ icon: Icon, label, value }) {
  return (
    <div className={`${cardClass} p-5`}>
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-[#526f79]">
          {label}
        </p>
        <Icon size={19} className="text-[#147e75]" />
      </div>
      <p className="mt-4 text-3xl font-bold text-[#153b56]">
        {value}
      </p>
    </div>
  );
}

function StatusBadge({ active }) {
  return (
    <span
      className={
        active
          ? "inline-flex rounded-full border border-[#147e75]/25 bg-[#147e75]/10 px-2.5 py-1 text-xs font-medium text-[#13796e]"
          : "inline-flex rounded-full border border-[#dcebe8] bg-[#edf6f3] px-2.5 py-1 text-xs font-medium text-[#64818b]"
      }
    >
      {active ? "Active" : "Inactive"}
    </span>
  );
}

function Modal({ title, onClose, children, busy }) {
  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#147e75]/15 bg-[#f7fbfa] p-5 text-[#153b56] shadow-2xl sm:p-6"
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <span className="text-xs font-semibold uppercase tracking-widest text-[#64818b]">
            Employee Management
          </span>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg p-2 text-[#244b60] hover:bg-[#edf6f3] disabled:opacity-40"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function FarmUsersPage({
  enableUpdateRole = false,
}) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [modal, setModal] = useState(null);
  const [selected, setSelected] = useState(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [modalError, setModalError] = useState("");
  const [modalNotice, setModalNotice] = useState("");
  const [notice, setNotice] = useState("");
  const [roleEditing, setRoleEditing] = useState(false);
  const [roleDraft, setRoleDraft] = useState("");
  const [managerDraft, setManagerDraft] = useState("");
  const { areas, selectedAreaId } = useSelectedArea();

  const loadUsers = useCallback(async (initial = false) => {
    if (initial) setLoading(true);
    else setRefreshing(true);

    try {
      const data = await farmUsersApi.list();
      setUsers(
        Array.isArray(data)
          ? data.filter((u) => ROLES.includes(u.role))
          : []
      );
      setError("");
      return true;
    } catch (err) {
      setError(err.message || "Unable to load employees.");
      return false;
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadUsers(true);
  }, [loadUsers]);

  const areaUsers = useMemo(() => {
    if (!selectedAreaId) {
      return users;
    }

    return users.filter(
      (user) => user.farmingAreaId === selectedAreaId
    );
  }, [users, selectedAreaId]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return areaUsers.filter((user) => {
      if (roleFilter !== "All" && user.role !== roleFilter) {
        return false;
      }
      if (
        statusFilter === "Active" &&
        !user.isActive
      ) {
        return false;
      }
      if (
        statusFilter === "Inactive" &&
        user.isActive
      ) {
        return false;
      }

      const content = [
        user.username,
        user.fullName,
        user.email,
        user.employeeId,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return content.includes(query);
    });
  }, [areaUsers, search, roleFilter, statusFilter]);
  const counts = useMemo(
    () => ({
      total: users.length,
      managers: users.filter(
        (u) => u.role === "FarmManager"
      ).length,
      staff: users.filter(
        (u) => u.role === "FarmStaff"
      ).length,
      active: users.filter((u) => u.isActive).length,
    }),
    [users]
  );

  function openModal(type, user = null) {
    setModal(type);
    setSelected(user);
    setPassword("");
    setModalError("");
    setModalNotice("");
    setRoleEditing(false);
    setNotice("");
  }

  function closeModal() {
    if (busy) return;
    setModal(null);
    setSelected(null);
    setPassword("");
    setModalError("");
    setModalNotice("");
    setRoleEditing(false);
  }

  function beginRoleChange() {
    if (!selected) return;
    setRoleDraft(
      selected.role === "FarmManager" ? "FarmStaff" : "FarmManager"
    );
    setManagerDraft("");
    setModalError("");
    setModalNotice("");
    setRoleEditing(true);
  }

  async function saveRoleChange() {
    if (!selected || !roleDraft || busy) return;

    const managerUserId =
      selected.role === "FarmManager" && roleDraft === "FarmStaff"
        ? managerDraft
        : null;

    if (roleDraft === "FarmStaff" && !managerUserId) {
      setModalError("Chọn Quản lý trại phụ trách nhân viên này.");
      return;
    }

    setBusy(true);
    setModalError("");
    setModalNotice("");

    try {
      const updated = await farmUsersApi.changeRole(
        selected.id,
        roleDraft,
        managerUserId
      );
      if (!updated?.id) {
        throw new Error("Backend returned invalid employee data.");
      }

      setSelected(updated);
      setUsers((current) =>
        current.map((user) =>
          user.id === updated.id ? { ...user, ...updated } : user
        )
      );
      setRoleEditing(false);
      setModalNotice("Role updated successfully.");
    } catch (err) {
      setModalError(err.message || "Unable to update employee role.");
    } finally {
      setBusy(false);
    }
  }

  async function execute(operation, successMessage) {
    if (busy) return;
    setBusy(true);
    setError("");
    setModalError("");
    setNotice("");

    try {
      await operation();
      setModal(null);
      setSelected(null);
      setPassword("");

      const reloaded = await loadUsers();
      if (reloaded) setNotice(successMessage);
    } catch (err) {
      if (modal) {
        setModalError(err.message || "Operation failed.");
      } else {
        setError(err.message || "Operation failed.");
      }
    } finally {
      setBusy(false);
    }
  }

  function saveEmployee(data) {
    if (!selected) {
      return execute(
        () => farmUsersApi.create(data),
        "Employee account created successfully."
      );
    }

    if (!enableUpdateRole) return;

    return execute(async () => {
      await farmUsersApi.update(selected.id, {
        fullName: data.fullName,
        email: data.email,
        phone: data.phone,
        employeeId: data.employeeId,
      });

      if (selected.role !== data.role) {
        await farmUsersApi.changeRole(
          selected.id,
          data.role
        );
      }
    }, "Employee updated successfully.");
  }

  function toggleStatus(user) {
    openModal("status", user);
  }

  function confirmStatus() {
    if (!selected) return;

    const activating = !selected.isActive;

    return execute(
      () => farmUsersApi.setStatus(selected.id, activating),
      activating
        ? "Employee account activated."
        : "Employee account deactivated."
    );
  }

  function confirmResetPassword() {
    if (!selected) return;

    if (password.length < 8) {
      setModalError(
        "New password must contain at least 8 characters."
      );
      return;
    }

    return execute(
      () => farmUsersApi.resetPassword(
        selected.id,
        password
      ),
      "Employee password reset successfully."
    );
  }

  async function viewDetails(user) {
    openModal("details", user);

    try {
      const details = await farmUsersApi.getById(user.id);
      setSelected((current) =>
        current?.id === user.id ? details : current
      );
    } catch {
      // The list already contains a usable employee summary.
    }
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1600px] space-y-6 text-[#153b56]">
      <PageReveal delay={0}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.2em] text-[#147e75]">
              Farm Administration
            </p>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Employee Management
            </h1>
            <p className="mt-2 text-sm text-[#64818b]">
              Create and manage Farm Manager and Farm Staff accounts.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => loadUsers()}
              disabled={loading || refreshing || busy}
              className={buttonSecondary}
            >
              <RefreshCw
                size={16}
                className={refreshing ? "animate-spin" : ""}
              />
              Refresh
            </button>

            <button
              type="button"
              onClick={() => openModal("create")}
              className="inline-flex items-center gap-2 rounded-xl bg-[#147e75] px-4 py-2.5 text-sm font-bold text-[#f7fbfa] hover:bg-[#13796e]"
            >
              <Plus size={17} />
              Create Employee
            </button>
          </div>
        </div>
      </PageReveal>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm text-red-300"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#147e75]/20 bg-[#147e75]/10 px-4 py-3 text-sm text-[#13796e]"
        >
          <CheckCircle2 size={17} />
          {notice}
        </div>
      )}

      <PageReveal delay={80}>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <MetricCard
            icon={UsersRound}
            label="Total Employees"
            value={counts.total}
          />
          <MetricCard
            icon={ShieldCheck}
            label="Farm Managers"
            value={counts.managers}
          />
          <MetricCard
            icon={UserRound}
            label="Farm Staff"
            value={counts.staff}
          />
          <MetricCard
            icon={CheckCircle2}
            label="Active Accounts"
            value={counts.active}
          />
        </div>
      </PageReveal>

      <PageReveal delay={140}>
        <section className={cardClass}>
          <div className="flex flex-wrap gap-3 border-b border-[#dcebe8]/[0.07] p-4 sm:p-5">
            <div className="relative min-w-[180px] flex-1">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64818b]"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search employees..."
                className="w-full rounded-xl border border-[#dcebe8] bg-[#f7fbfa] py-2.5 pl-10 pr-3 text-sm text-[#153b56] outline-none placeholder:text-[#64818b] focus:border-[#147e75]/50"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              aria-label="Filter by role"
              className="rounded-xl border border-[#dcebe8] bg-[#f7fbfa] px-3 py-2.5 text-sm text-[#244b60]"
            >
              <option value="All">All Roles</option>
              <option value="FarmManager">Farm Manager</option>
              <option value="FarmStaff">Farm Staff</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="rounded-xl border border-[#dcebe8] bg-[#f7fbfa] px-3 py-2.5 text-sm text-[#244b60]"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead className="bg-[#edf6f3] text-xs uppercase tracking-wide text-[#64818b]">
                <tr>
                  <th className="px-5 py-4">Employee</th>
                  <th className="px-5 py-4">Role</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#dcebe8]/[0.06]">
                {loading ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-12 text-center text-[#244b60]">
                      <LoaderCircle
                        size={24}
                        className="mx-auto mb-3 animate-spin text-[#147e75]"
                      />
                      Loading employees...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-12 text-center text-[#526f79]">
                      No employees found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((user) => (
                    <tr
                      key={user.id}
                      className="transition-colors hover:bg-[#e8f5ef]"
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-[#244b60]">
                          {user.fullName || user.username}
                        </p>
                        <p className="mt-1 text-xs text-[#64818b]">
                          {user.username} · {user.email}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-[#244b60]">
                        {user.role === "FarmManager"
                          ? "Farm Manager"
                          : "Farm Staff"}
                      </td>

                      <td className="px-5 py-4">
                        <StatusBadge active={user.isActive} />
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            className={buttonSecondary}
                            onClick={() => viewDetails(user)}
                            title="View details"
                          >
                            <Eye size={15} />
                            View
                          </button>

                          {enableUpdateRole && (
                            <button
                              type="button"
                              className={buttonSecondary}
                              onClick={() => openModal("edit", user)}
                            >
                              <Pencil size={15} />
                              Edit
                            </button>
                          )}

                          <button
                            type="button"
                            className={buttonSecondary}
                            onClick={() => toggleStatus(user)}
                            disabled={busy}
                          >
                            {user.isActive
                              ? "Deactivate"
                              : "Activate"}
                          </button>

                          <button
                            type="button"
                            className={buttonSecondary}
                            onClick={() => openModal("reset", user)}
                          >
                            <KeyRound size={15} />
                            Reset
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="border-t border-[#dcebe8]/[0.07] px-5 py-3 text-xs text-[#64818b]">
            Showing {filtered.length} of {users.length} employees
          </div>
        </section>
      </PageReveal>

      {modal && (
        <Modal
          title="Employee Management"
          busy={busy}
          onClose={closeModal}
        >
          {(modal === "create" || modal === "edit") && (
            <EmployeeForm
              employee={modal === "edit" ? selected : null}
              onSubmit={saveEmployee}
              onCancel={closeModal}
              loading={busy}
              areas={areas}
              selectedAreaId={selectedAreaId}
              managers={users.filter((user) => user.role === "FarmManager")}
            />
          )}

          {modal === "details" && selected && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold">
                Employee Details
              </h2>

              {[
                ["Full Name", selected.fullName],
                ["Username", selected.username],
                ["Email", selected.email],
                ["Role", selected.role],
                ["Phone", selected.phone],
                ["User Code", selected.userCode],
                [
                  "Status",
                  selected.isActive ? "Active" : "Inactive",
                ],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex justify-between gap-4 border-b border-[#dcebe8] py-2 text-sm"
                >
                  <span className="text-[#64818b]">
                    {label}
                  </span>
                  <span className="break-all text-right text-[#244b60]">
                    {value || "—"}
                  </span>
                </div>
              ))}

              {roleEditing ? (
                <div className="space-y-4 rounded-xl border border-[#dcebe8] p-4">
                  <label className="block text-xs font-semibold text-[#244b60]">
                    New role
                    <select
                      value={roleDraft}
                      onChange={(event) => {
                        setRoleDraft(event.target.value);
                        setManagerDraft("");
                        setModalError("");
                      }}
                      disabled={busy}
                      className="mt-1.5 w-full rounded-xl border border-[#dcebe8] bg-[#f7fbfa] px-4 py-3 text-sm text-[#153b56] outline-none focus:border-[#147e75]/60 disabled:opacity-50"
                    >
                      {ROLES.filter((role) => role !== selected.role).map(
                        (role) => (
                          <option key={role} value={role}>
                            {role === "FarmManager" ? "Farm Manager" : "Farm Staff"}
                          </option>
                        )
                      )}
                    </select>
                  </label>

                  {selected.role === "FarmManager" &&
                    roleDraft === "FarmStaff" && (
                      <label className="block text-xs font-semibold text-[#244b60]">
                        Responsible Farm Manager
                        <select
                          value={managerDraft}
                          onChange={(event) => {
                            setManagerDraft(event.target.value);
                            setModalError("");
                          }}
                          disabled={busy || !assignedAreaId(selected)}
                          className="mt-1.5 w-full rounded-xl border border-[#dcebe8] bg-[#f7fbfa] px-4 py-3 text-sm text-[#153b56] outline-none focus:border-[#147e75]/60 disabled:opacity-50"
                        >
                          <option value="">Select a manager</option>
                          {users
                            .filter(
                              (user) =>
                                user.role === "FarmManager" &&
                                user.isActive &&
                                user.id !== selected.id &&
                                managesArea(user, assignedAreaId(selected))
                            )
                            .map((manager) => (
                              <option key={manager.id} value={manager.id}>
                                {manager.fullName || manager.username}
                              </option>
                            ))}
                        </select>
                        {!assignedAreaId(selected) && (
                          <span className="mt-1 block font-normal text-amber-700">
                            This manager must have exactly one assigned area before changing roles.
                          </span>
                        )}
                      </label>
                    )}

                  <div className="flex justify-end gap-3">
                    <button
                      type="button"
                      className={buttonSecondary}
                      onClick={() => {
                        setRoleEditing(false);
                        setModalError("");
                      }}
                      disabled={busy}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={saveRoleChange}
                      disabled={
                        busy ||
                        (selected.role === "FarmManager" &&
                          roleDraft === "FarmStaff" &&
                          (!assignedAreaId(selected) || !managerDraft))
                      }
                      className="rounded-xl bg-[#147e75] px-4 py-2.5 text-sm font-bold text-[#f7fbfa] disabled:opacity-50"
                    >
                      {busy ? "Saving..." : "Save role"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    className={buttonSecondary}
                    onClick={closeModal}
                    disabled={busy}
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    className="rounded-xl bg-[#147e75] px-4 py-2.5 text-sm font-bold text-[#f7fbfa] disabled:opacity-50"
                    onClick={beginRoleChange}
                    disabled={busy}
                  >
                    Change role
                  </button>
                </div>
              )}
            </div>
          )}

          {modal === "status" && selected && (
            <div className="space-y-5">
              <h2 className="text-xl font-bold">
                {selected.isActive
                  ? "Deactivate Account"
                  : "Activate Account"}
              </h2>

              <p className="text-sm leading-6 text-[#244b60]">
                {selected.isActive
                  ? `Deactivate ${selected.username}? This account should no longer be allowed to sign in.`
                  : `Activate ${selected.username}? This account will be eligible to sign in again.`}
              </p>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  className={buttonSecondary}
                  onClick={closeModal}
                  disabled={busy}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={confirmStatus}
                  disabled={busy}
                  className="rounded-xl bg-[#147e75] px-4 py-2.5 text-sm font-bold text-[#f7fbfa] disabled:opacity-50"
                >
                  {busy ? "Saving..." : "Confirm"}
                </button>
              </div>
            </div>
          )}

          {modal === "reset" && selected && (
            <form
              className="space-y-5"
              onSubmit={(event) => {
                event.preventDefault();
                confirmResetPassword();
              }}
            >
              <h2 className="text-xl font-bold">
                Reset Password
              </h2>

              <p className="text-sm text-[#244b60]">
                Set a new password for{" "}
                <strong className="text-[#153b56]">
                  {selected.username}
                </strong>
                .
              </p>

              <input
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setModalError("");
                }}
                minLength={8}
                autoComplete="new-password"
                required
                placeholder="New password (minimum 8 characters)"
                className="w-full rounded-xl border border-[#dcebe8] bg-[#f7fbfa] px-4 py-3 text-sm text-[#153b56] outline-none focus:border-[#147e75]/50"
              />

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  className={buttonSecondary}
                  onClick={closeModal}
                  disabled={busy}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={busy || password.length < 8}
                  className="rounded-xl bg-[#147e75] px-4 py-2.5 text-sm font-bold text-[#f7fbfa] disabled:opacity-50"
                >
                  {busy ? "Saving..." : "Reset Password"}
                </button>
              </div>
            </form>
          )}

          {modalNotice && (
            <div
              role="status"
              className="mt-4 rounded-xl border border-[#147e75]/20 bg-[#147e75]/10 px-4 py-3 text-sm text-[#13796e]"
            >
              {modalNotice}
            </div>
          )}

          {modalError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
            >
              {modalError}
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
