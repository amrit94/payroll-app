import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { AlertTriangle, Check, RefreshCw } from 'lucide-react';
import { API_BASE_URL } from './config';
import { getHashParam, setHashParams } from './urlState';
// Import Types
import type { Employee, Attendance, CashAdvanceDetail, MonthlySummary, ActivityLog } from './types';

// Import Components
import LoginView from './components/LoginView';
import Sidebar from './components/Sidebar';
import DashboardView from './components/DashboardView';
import AttendanceLedgerView from './components/AttendanceLedgerView';
import MonthlySnapshotView from './components/MonthlySnapshotView';
import EmployeeDailyLogsView from './components/EmployeeDailyLogsView';
import PaddyVendorsView from './components/PaddyVendorsView';
import ExpensesView from './components/ExpensesView';
import DocsView from './components/DocsView';
import ActivitySidebar from './components/ActivitySidebar';
import { 
  AddEmployeeModal, 
  EditEmployeeModal,
  AddExtraWorkModal,
  AddAdvanceModal
} from './components/Modals';
export default function App() {
  // Auth state
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [currentUser, setCurrentUser] = useState<any | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(!!localStorage.getItem('token'));

  useEffect(() => {
    const checkAuth = async () => {
      if (token) {
        try {
          const res = await axios.get(`${API_BASE_URL}/api/auth/me`);
          setCurrentUser(res.data);
        } catch (err) {
          console.error('Session validation failed', err);
          handleLogout();
        } finally {
          setAuthLoading(false);
        }
      } else {
        setAuthLoading(false);
      }
    };
    checkAuth();
  }, [token]);

  useEffect(() => {
    const handleAuthError = () => {
      handleLogout();
    };
    window.addEventListener('auth_error', handleAuthError);
    return () => window.removeEventListener('auth_error', handleAuthError);
  }, []);

  const handleLoginSuccess = (newToken: string) => {
    localStorage.setItem('token', newToken);
    setToken(newToken);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setCurrentUser(null);
  };

  // Navigation & Date contexts
  const getTabFromHash = (): 'dashboard' | 'attendance' | 'monthly_snapshot' | 'emp_reports' | 'paddy_vendors' | 'paddy_compare' | 'expenses' | 'docs' => {
    const hash = window.location.hash.replace('#/', '');
    const cleanTab = hash.split('?')[0];
    if (['dashboard', 'attendance', 'monthly_snapshot', 'emp_reports', 'paddy_vendors', 'paddy_compare', 'expenses', 'docs'].includes(cleanTab)) {
      return cleanTab as any;
    }
    return 'dashboard';
  };

  const [activeTab, setActiveTab] = useState<'dashboard' | 'attendance' | 'monthly_snapshot' | 'emp_reports' | 'paddy_vendors' | 'paddy_compare' | 'expenses' | 'docs'>(getTabFromHash());
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  useEffect(() => {
    const cleanHash = window.location.hash.replace('#/', '').split('?')[0];
    if (cleanHash !== activeTab) {
      window.location.hash = `#/${activeTab}`;
    }
  }, [activeTab]);

  useEffect(() => {
    const handleHashChange = () => {
      const tab = getTabFromHash();
      setActiveTab(tab);
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const [selectedMonth, setSelectedMonthState] = useState<string>(() => {
    const monthParam = getHashParam('month');
    if (monthParam && /^\d{4}-\d{2}$/.test(monthParam)) return monthParam;
    const dateParam = getHashParam('date');
    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) return dateParam.substring(0, 7);
    return new Date().toISOString().substring(0, 7);
  }); // YYYY-MM

  const [selectedDate, setSelectedDateState] = useState<string>(() => {
    const dateParam = getHashParam('date');
    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) return dateParam;
    const monthParam = getHashParam('month');
    const today = new Date().toISOString().substring(0, 10);
    if (monthParam && /^\d{4}-\d{2}$/.test(monthParam) && today.substring(0, 7) !== monthParam) {
      const day = parseInt(today.substring(8, 10), 10);
      const [yearStr, monthStr] = monthParam.split('-');
      const lastDay = new Date(parseInt(yearStr, 10), parseInt(monthStr, 10), 0).getDate();
      return `${monthParam}-${String(Math.min(day, lastDay)).padStart(2, '0')}`;
    }
    return today;
  }); // YYYY-MM-DD

  const [isCycleLocked, setIsCycleLocked] = useState<boolean>(false);

  const setSelectedMonth = (nextMonth: string) => {
    if (!nextMonth || !/^\d{4}-\d{2}$/.test(nextMonth)) return;
    setSelectedMonthState(nextMonth);
    setSelectedDateState((prevDate) => {
      if (prevDate.substring(0, 7) === nextMonth) return prevDate;
      const day = parseInt(prevDate.substring(8, 10), 10);
      const [yearStr, monthStr] = nextMonth.split('-');
      const lastDay = new Date(parseInt(yearStr, 10), parseInt(monthStr, 10), 0).getDate();
      return `${nextMonth}-${String(Math.min(day, lastDay)).padStart(2, '0')}`;
    });
  };

  const setSelectedDate = (nextDate: string) => {
    if (!nextDate || !/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) return;
    setSelectedDateState(nextDate);
    const nextMonth = nextDate.substring(0, 7);
    setSelectedMonthState((prevMonth) => (prevMonth === nextMonth ? prevMonth : nextMonth));
  };

  useEffect(() => {
    if (activeTab === 'attendance') {
      setHashParams({ date: selectedDate, month: null });
    } else if (activeTab === 'emp_reports' || activeTab === 'monthly_snapshot' || activeTab === 'dashboard' || activeTab === 'expenses') {
      setHashParams({ month: selectedMonth, date: null });
    }
  }, [activeTab, selectedMonth, selectedDate]);

  // Employee Daily report states
  const [selectedReportEmployeeId, setSelectedReportEmployeeId] = useState<number | null>(() => {
    const param = getHashParam('emp');
    const parsed = param ? Number(param) : NaN;
    return !Number.isNaN(parsed) && parsed > 0 ? parsed : null;
  });

  useEffect(() => {
    if (activeTab === 'emp_reports' && selectedReportEmployeeId !== null) {
      setHashParams({ emp: selectedReportEmployeeId });
    } else if (activeTab !== 'emp_reports') {
      setHashParams({ emp: null, mode: null, year: null, sort: null, order: null });
    }
  }, [activeTab, selectedReportEmployeeId]);
  const [employeeReport, setEmployeeReport] = useState<any | null>(null);
  const [reportLoading, setReportLoading] = useState<boolean>(false);

  // App Data State
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [advances, setAdvances] = useState<CashAdvanceDetail[]>([]);
  const [summary, setSummary] = useState<MonthlySummary | null>(null);

  // Modal / Input States
  const [showAddEmpModal, setShowAddEmpModal] = useState<boolean>(false);
  const [showEditEmpModal, setShowEditEmpModal] = useState<boolean>(false);
  const [editingEmp, setEditingEmp] = useState<Employee | null>(null);
  
  const [newEmpName, setNewEmpName] = useState('');
  const [newEmpId, setNewEmpId] = useState('');
  const [newEmpRate, setNewEmpRate] = useState<number>(20.00);
  const [newEmpStatus, setNewEmpStatus] = useState<boolean>(true);
  const [editConsistencyBonus, setEditConsistencyBonus] = useState<string>('');
  const [initialConsistencyBonus, setInitialConsistencyBonus] = useState<number>(0);

  // Extra work allocation modal
  const [showExtraWorkModal, setShowExtraWorkModal] = useState<boolean>(false);
  const [activeAttendanceId, setActiveAttendanceId] = useState<number | null>(null);
  const [activeExtraWorkEmployeeId, setActiveExtraWorkEmployeeId] = useState<number | null>(null);
  const [extraWorkTag, setExtraWorkTag] = useState<string>('Husk Packing');
  const [availableExtraWorkTags, setAvailableExtraWorkTags] = useState<string[]>(['Husk Packing', 'Rice delivery', 'Paddy']);
  const [customTag, setCustomTag] = useState('');
  const [extraWorkAmount, setExtraWorkAmount] = useState<number>(0);
  const [extraWorkDesc, setExtraWorkDesc] = useState('');

  // Cash advance tag modal
  const [showAdvanceModal, setShowAdvanceModal] = useState<boolean>(false);
  const [activeAdvanceEmployeeId, setActiveAdvanceEmployeeId] = useState<number | null>(null);
  const [advTag, setAdvTag] = useState<string>('Personal');
  const [availableAdvanceTags, setAvailableAdvanceTags] = useState<string[]>(['Personal', 'Transport', 'Medical', 'Festival']);
  const [advCustomTag, setAdvCustomTag] = useState('');
  const [advAmount, setAdvAmount] = useState<number>(100);
  const [advDesc, setAdvDesc] = useState('');

  // General feedback messages
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  // Live Audit Mutation Logs State
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);

  const addMutationLog = (message: string, action: ActivityLog['action'], entity: ActivityLog['entity']) => {
    if (action === 'ERROR') {
      const newLog: ActivityLog = {
        id: Math.random().toString(36).substring(2, 9),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        action,
        entity,
        message
      };
      setActivityLogs(prev => [newLog, ...prev]);
    } else {
      fetchAuditLogs();
    }
  };

  // Fetch initial data & react to context changes
  useEffect(() => {
    fetchEmployees();
    fetchAuditLogs();
    fetchExtraWorkTags();
    fetchAdvanceTags();
  }, []);

  useEffect(() => {
    if (activeTab === 'attendance') {
      fetchAttendance(selectedDate);
    }
  }, [selectedDate, activeTab]);

  useEffect(() => {
    if (activeTab === 'dashboard' || activeTab === 'monthly_snapshot') {
      fetchSummary(selectedMonth);
    }
    fetchCycleLock(selectedMonth);
  }, [selectedMonth, activeTab]);

  useEffect(() => {
    if (activeTab === 'emp_reports' && selectedReportEmployeeId) {
      fetchEmployeeReport(selectedReportEmployeeId, selectedMonth);
    }
  }, [activeTab, selectedReportEmployeeId, selectedMonth]);

  useEffect(() => {
    if (employees.length === 0) return;
    const savedExists = selectedReportEmployeeId !== null && employees.some((e) => e.id === selectedReportEmployeeId);
    if (!savedExists) {
      setSelectedReportEmployeeId(employees[0].id);
    }
  }, [employees, selectedReportEmployeeId]);

  const fetchEmployeeReport = async (empId: number, monthStr: string) => {
    try {
      setReportLoading(true);
      setErrorMsg(null);
      const res = await axios.get(`${API_BASE_URL}/api/employees/${empId}/attendance?month=${monthStr}`);
      setEmployeeReport(res.data);
    } catch (err: any) {
      showToast(err.response?.data?.detail || "Could not fetch employee report.", true);
      setEmployeeReport(null);
    } finally {
      setReportLoading(false);
    }
  };

  // Toast alert auto-clear helper
  const showToast = (message: string, isError: boolean = false) => {
    if (isError) {
      setErrorMsg(message);
      setTimeout(() => setErrorMsg(null), 5000);
    } else {
      setSuccessMsg(message);
      setTimeout(() => setSuccessMsg(null), 4000);
    }
  };

  // --- API OPERATIONS ---

  const fetchExtraWorkTags = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/api/attendance/extra-work-tags`);
      const names = (res.data || []).map((t: any) => t.name).filter(Boolean);
      if (names.length > 0) {
        setAvailableExtraWorkTags(names);
      }
    } catch (err) {
      console.error("Failed to fetch extra work tags", err);
    }
  };

  const fetchAdvanceTags = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/api/advances/tags`);
      const names = (res.data || []).map((t: any) => t.name).filter(Boolean);
      if (names.length > 0) {
        setAvailableAdvanceTags(names);
      }
    } catch (err) {
      console.error("Failed to fetch cash advance tags", err);
    }
  };

  const fetchEmployees = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/api/employees`);
      setEmployees(res.data);
    } catch (err: any) {
      showToast(err.response?.data?.detail || "Failed to load employees", true);
    }
  };

  const fetchAuditLogs = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/api/audit-logs`);
      const formattedLogs: ActivityLog[] = res.data.map((log: any) => {
        const parsedDate = new Date(log.timestamp.endsWith('Z') ? log.timestamp : log.timestamp + 'Z');
        return {
          id: String(log.id),
          action: log.action,
          entity: log.entity,
          message: log.message,
          timestamp: parsedDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        };
      });
      setActivityLogs(formattedLogs);
    } catch (err) {
      console.error("Failed to fetch audit logs", err);
    }
  };

  const handleClearLogs = async () => {
    try {
      await axios.delete(`${API_BASE_URL}/api/audit-logs`);
      fetchAuditLogs();
    } catch (err) {
      showToast("Failed to clear audit logs in database", true);
    }
  };

  const fetchCycleLock = async (month: string) => {
    try {
      const res = await axios.get(`${API_BASE_URL}/api/cycles/${month}`);
      setIsCycleLocked(res.data.is_locked);
    } catch (err) {
      setIsCycleLocked(false);
    }
  };

  const fetchAttendance = async (dateStr: string) => {
    setLoading(true);
    try {
      const monthStr = dateStr.substring(0, 7);
      const [attRes, advRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/api/attendance?date_str=${dateStr}`),
        axios.get(`${API_BASE_URL}/api/advances?month=${monthStr}`),
      ]);
      setAttendance(attRes.data);
      setAdvances(advRes.data);
      // Synchronize lock status for the date
      await fetchCycleLock(monthStr);
    } catch (err: any) {
      showToast(err.response?.data?.detail || "Failed to fetch daily ledger", true);
    } finally {
      setLoading(false);
    }
  };

  const refreshAdvances = async (monthStr: string) => {
    try {
      const res = await axios.get(`${API_BASE_URL}/api/advances?month=${monthStr}`);
      setAdvances(res.data);
    } catch (err: any) {
      showToast(err.response?.data?.detail || "Failed to fetch cash advances", true);
    }
  };

  const fetchSummary = async (monthStr: string) => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE_URL}/api/reports/summary?month=${monthStr}`);
      setSummary(res.data);
    } catch (err: any) {
      showToast(err.response?.data?.detail || "Failed to compile monthly aggregation", true);
    } finally {
      setLoading(false);
    }
  };

  const getNextEmployeeIdPreview = (): string => {
    let maxNum = 0;
    for (const emp of employees) {
      const match = (emp.employee_id || '').match(/(\d+)$/);
      if (match) {
        maxNum = Math.max(maxNum, parseInt(match[1], 10));
      }
      maxNum = Math.max(maxNum, emp.id);
    }
    return `EMP${String(maxNum + 1).padStart(3, '0')}`;
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmpName.trim()) {
      showToast("Employee name is required to register an employee", true);
      return;
    }
    try {
      const res = await axios.post(`${API_BASE_URL}/api/employees`, {
        name: newEmpName,
        hourly_rate: Number(newEmpRate),
        is_active: newEmpStatus
      });
      const createdId = res.data?.employee_id || newEmpId;
      showToast(`New employee successfully onboarded (${createdId})`);
      addMutationLog(`Onboarded employee '${newEmpName}' (${createdId}) with hourly rate ₹${newEmpRate.toFixed(2)}`, 'CREATE', 'Employee');
      setShowAddEmpModal(false);
      // Reset state
      setNewEmpId('');
      setNewEmpName('');
      setNewEmpRate(20);
      setNewEmpStatus(true);
      fetchEmployees();
      if (activeTab === 'attendance') {
        fetchAttendance(selectedDate);
      }
    } catch (err: any) {
      const errMsg = err.response?.data?.detail || "Error onboarding employee";
      showToast(errMsg, true);
      addMutationLog(`Failed to onboard employee '${newEmpName}': ${errMsg}`, 'ERROR', 'Employee');
    }
  };

  const handleOpenEditEmployee = async (emp: Employee) => {
    setEditingEmp(emp);
    setNewEmpName(emp.name);
    setNewEmpRate(emp.hourly_rate);
    setNewEmpStatus(emp.is_active);
    setEditConsistencyBonus('');
    setInitialConsistencyBonus(0);
    setShowEditEmpModal(true);

    try {
      const res = await axios.get(`${API_BASE_URL}/api/employees/${emp.id}/attendance?month=${selectedMonth}`);
      const existingBonus = Number(res.data?.consistency_bonus || 0);
      setInitialConsistencyBonus(existingBonus);
      setEditConsistencyBonus(existingBonus > 0 ? String(existingBonus) : '');
    } catch (err) {
      console.error('Failed to load employee consistency bonus', err);
    }
  };

  const handleUpdateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmp || !newEmpName.trim()) {
      showToast("Employee name is required", true);
      return;
    }
    try {
      await axios.put(`${API_BASE_URL}/api/employees/${editingEmp.id}`, {
        name: newEmpName,
        hourly_rate: Number(newEmpRate),
        is_active: newEmpStatus,
      });

      const parsedBonus = editConsistencyBonus.trim() === '' ? 0 : Number(editConsistencyBonus);
      if (!isCycleLocked && !Number.isNaN(parsedBonus) && parsedBonus >= 0 && parsedBonus !== initialConsistencyBonus) {
        await axios.post(`${API_BASE_URL}/api/reports/consistency-bonus`, {
          employee_id: editingEmp.id,
          month: selectedMonth,
          amount: parsedBonus,
        });
        addMutationLog(
          parsedBonus > 0
            ? `Set consistency bonus ₹${parsedBonus.toFixed(2)} for '${newEmpName}' (${selectedMonth})`
            : `Removed consistency bonus for '${newEmpName}' (${selectedMonth})`,
          parsedBonus > 0 ? 'UPDATE' : 'DELETE',
          'Consistency Bonus'
        );
      }

      showToast("Employee details updated successfully");
      addMutationLog(
        `Updated employee '${newEmpName}' (${editingEmp.employee_id}) — ₹${Number(newEmpRate).toFixed(2)}/hr, ${newEmpStatus ? 'Active' : 'Inactive'}`,
        'UPDATE',
        'Employee'
      );
      setShowEditEmpModal(false);
      setEditingEmp(null);
      await fetchEmployees();
      if (activeTab === 'attendance') {
        await fetchAttendance(selectedDate);
      }
      if (activeTab === 'emp_reports' && selectedReportEmployeeId === editingEmp.id) {
        await fetchEmployeeReport(editingEmp.id, selectedMonth);
      }
    } catch (err: any) {
      const errMsg = err.response?.data?.detail || "Error updating employee details";
      showToast(errMsg, true);
      addMutationLog(`Failed to update employee '${editingEmp.name}': ${errMsg}`, 'ERROR', 'Employee');
    }
  };

  const handleAttendanceChange = async (employeeId: number, hours: string) => {
    // If hours is empty, map it as null (Absent state)
    const hoursNum = hours === "" ? null : Number(hours);
    try {
      await axios.post(`${API_BASE_URL}/api/attendance`, {
        employee_id: employeeId,
        date: selectedDate,
        hours_logged: hoursNum
      });
      const emp = employees.find(e => e.id === employeeId);
      const empName = emp ? emp.name : `ID ${employeeId}`;
      const empUid = emp ? emp.employee_id : '';
      const actionMsg = hoursNum === null ? "set Absent" : `set to ${hoursNum.toFixed(2)} hrs`;
      addMutationLog(`Recorded attendance for ${empName} (${empUid}): ${actionMsg} on ${selectedDate}`, 'UPDATE', 'Attendance');
      // Soft refresh local attendance array
      fetchAttendance(selectedDate);
    } catch (err: any) {
      const emp = employees.find(e => e.id === employeeId);
      const empName = emp ? emp.name : `ID ${employeeId}`;
      const errMsg = err.response?.data?.detail || "Error recording hours. Check lock state.";
      showToast(errMsg, true);
      addMutationLog(`Failed to update attendance for ${empName}: ${errMsg}`, 'ERROR', 'Attendance');
    }
  };

  const handleOpenExtraWork = (attId: number, employeeId: number) => {
    setActiveAttendanceId(attId);
    setActiveExtraWorkEmployeeId(employeeId);
    setExtraWorkTag('Husk Packing');
    setCustomTag('');
    setExtraWorkAmount(10);
    setExtraWorkDesc('');
    setShowExtraWorkModal(true);
  };

  const handleAddExtraWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activeAttendanceId === null && activeExtraWorkEmployeeId === null) return;

    const finalTag = extraWorkTag === 'Custom' ? customTag : extraWorkTag;
    if (!finalTag.trim()) {
      showToast("Please provide a classification tag descriptive label", true);
      return;
    }

    try {
      let targetAttId = activeAttendanceId || 0;
      if (targetAttId === 0 && activeExtraWorkEmployeeId !== null) {
        const attRes = await axios.post(`${API_BASE_URL}/api/attendance`, {
          employee_id: activeExtraWorkEmployeeId,
          date: selectedDate,
          hours_logged: null,
        });
        targetAttId = attRes.data.id;
      }

      await axios.post(`${API_BASE_URL}/api/attendance/${targetAttId}/extra-work`, {
        tag: finalTag,
        amount: Number(extraWorkAmount),
        description: extraWorkDesc || undefined
      });
      showToast("Bonus extra work tag successfully allocated.");
      const targetAtt = attendance.find(a => a.employee.id === activeExtraWorkEmployeeId);
      const empName = targetAtt ? targetAtt.employee.name : 'Unknown';
      addMutationLog(`Allocated '${finalTag}' tag bonus (+₹${extraWorkAmount}) for ${empName} on ${selectedDate}`, 'CREATE', 'Attendance');
      setShowExtraWorkModal(false);
      if (extraWorkTag === 'Custom') {
        await fetchExtraWorkTags();
      }
      fetchAttendance(selectedDate);
    } catch (err: any) {
      const errMsg = err.response?.data?.detail || "Failed to append extra work tag.";
      showToast(errMsg, true);
      addMutationLog(`Failed to allocate extra work bonus: ${errMsg}`, 'ERROR', 'Attendance');
    }
  };

  const handleDeleteExtraWork = async (extraId: number) => {
    if (window.confirm("Are you sure you want to remove this extra work assignment?")) {
      try {
        await axios.delete(`${API_BASE_URL}/api/attendance/extra-work/${extraId}`);
        showToast("Extra work bonus removed.");
        addMutationLog(`Removed extra work tag bonus allocation ID ${extraId}`, 'DELETE', 'Attendance');
        fetchAttendance(selectedDate);
      } catch (err: any) {
        const errMsg = err.response?.data?.detail || "Failed to delete extra work record";
        showToast(errMsg, true);
        addMutationLog(`Failed to delete extra work bonus ID ${extraId}: ${errMsg}`, 'ERROR', 'Attendance');
      }
    }
  };

  const handleOpenAdvanceModal = (employeeId: number) => {
    setActiveAdvanceEmployeeId(employeeId);
    setAdvTag(availableAdvanceTags[0] || 'Personal');
    setAdvCustomTag('');
    setAdvAmount(100);
    setAdvDesc('');
    setShowAdvanceModal(true);
  };

  const handleAddAdvanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAdvanceEmployeeId) return;
    if (advAmount <= 0) {
      showToast("Cash advance amount must be greater than zero", true);
      return;
    }
    const finalTag = advTag === 'Custom' ? advCustomTag.trim() : advTag;
    if (!finalTag) {
      showToast("Please provide a cash advance tag label", true);
      return;
    }
    try {
      await axios.post(`${API_BASE_URL}/api/advances`, {
        employee_id: activeAdvanceEmployeeId,
        date: selectedDate,
        tag: finalTag,
        amount: Number(advAmount),
        description: advDesc || undefined,
      });
      showToast("Cash advance recorded.");
      const emp = employees.find(e => e.id === activeAdvanceEmployeeId);
      const empName = emp ? emp.name : `ID ${activeAdvanceEmployeeId}`;
      addMutationLog(`Issued ₹${advAmount.toFixed(2)} [${finalTag}] cash advance to ${empName} on ${selectedDate}`, 'CREATE', 'Cash Advance');
      setShowAdvanceModal(false);
      if (advTag === 'Custom') {
        await fetchAdvanceTags();
      }
      await refreshAdvances(selectedDate.substring(0, 7));
    } catch (err: any) {
      const errMsg = err.response?.data?.detail || "Failed to register advance. Month may be locked.";
      showToast(errMsg, true);
      addMutationLog(`Failed to issue cash advance: ${errMsg}`, 'ERROR', 'Cash Advance');
    }
  };

  const handleDeleteAdvance = async (advId: number) => {
    if (window.confirm("Are you sure you want to void this cash advance?")) {
      try {
        await axios.delete(`${API_BASE_URL}/api/advances/${advId}`);
        showToast("Advance transaction voided.");
        addMutationLog(`Voided cash advance transaction record ID ${advId}`, 'DELETE', 'Cash Advance');
        await refreshAdvances(selectedDate.substring(0, 7));
      } catch (err: any) {
        const errMsg = err.response?.data?.detail || "Failed to delete cash advance";
        showToast(errMsg, true);
        addMutationLog(`Failed to void cash advance ID ${advId}: ${errMsg}`, 'ERROR', 'Cash Advance');
      }
    }
  };

  const handleSaveConsistencyBonus = async (
    employeeId: number,
    amount: number,
    note?: string
  ): Promise<boolean> => {
    try {
      await axios.post(`${API_BASE_URL}/api/reports/consistency-bonus`, {
        employee_id: employeeId,
        month: selectedMonth,
        amount: Number(amount),
        note: note?.trim() || undefined,
      });
      showToast(
        amount > 0
          ? "Consistency bonus saved."
          : "Consistency bonus removed."
      );
      const emp = employees.find((e) => e.id === employeeId);
      const empName = emp ? emp.name : `ID ${employeeId}`;
      addMutationLog(
        amount > 0
          ? `Set consistency bonus ₹${Number(amount).toFixed(2)} for ${empName} (${selectedMonth})`
          : `Removed consistency bonus for ${empName} (${selectedMonth})`,
        amount > 0 ? 'UPDATE' : 'DELETE',
        'Consistency Bonus'
      );
      await fetchEmployeeReport(employeeId, selectedMonth);
      return true;
    } catch (err: any) {
      const errMsg =
        err.response?.data?.detail || "Failed to save consistency bonus.";
      showToast(errMsg, true);
      addMutationLog(
        `Failed to update consistency bonus: ${errMsg}`,
        'ERROR',
        'Consistency Bonus'
      );
      return false;
    }
  };

  const handleLockCycle = async () => {
    if (window.confirm(`CRITICAL CONFIRMATION:\n\nAre you sure you want to lock the payroll cycle for '${selectedMonth}'?\n\nThis is an IMMUTABLE action. All work logs, rates, extra tags, and advance values in this month will lock into read-only records. This prevents any further modifications.`)) {
      try {
        await axios.post(`${API_BASE_URL}/api/cycles/lock`, {
          month: selectedMonth
        });
        showToast("Payroll cycle locked successfully. All historical sheets are now read-only.");
        addMutationLog(`Finalized and locked payroll cycle for month cycle ${selectedMonth}`, 'LOCK', 'Cycle');
        setIsCycleLocked(true);
        fetchSummary(selectedMonth);
      } catch (err: any) {
        const errMsg = err.response?.data?.detail || "Failed to lock cycle";
        showToast(errMsg, true);
        addMutationLog(`Failed to lock cycle ${selectedMonth}: ${errMsg}`, 'LOCK', 'Cycle');
      }
    }
  };

  const downloadAuthenticatedFile = async (url: string, fallbackFilename: string) => {
    try {
      const res = await axios.get(url, { responseType: 'blob' });
      const disposition = res.headers['content-disposition'] || '';
      const filenameMatch = disposition.match(/filename="?([^";]+)"?/i);
      const filename = filenameMatch?.[1] || fallbackFilename;

      const blobUrl = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err: any) {
      let errMsg = "Failed to download report.";
      if (err?.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text();
          const parsed = JSON.parse(text);
          if (parsed?.detail) errMsg = parsed.detail;
        } catch {
          // ignore blob parse errors
        }
      } else if (err?.response?.data?.detail) {
        errMsg = err.response.data.detail;
      }
      showToast(errMsg, true);
    }
  };

  const handleExportExcel = () => {
    downloadAuthenticatedFile(
      `${API_BASE_URL}/api/reports/excel?month=${selectedMonth}`,
      `Payroll_Report_${selectedMonth}.xlsx`
    );
  };

  const handleExportPdf = () => {
    downloadAuthenticatedFile(
      `${API_BASE_URL}/api/reports/pdf?month=${selectedMonth}`,
      `Payroll_Report_${selectedMonth}.pdf`
    );
  };

  const handleExportEmployeeExcel = () => {
    if (!selectedReportEmployeeId) return;
    const emp = employees.find((e) => e.id === selectedReportEmployeeId);
    const empCode = emp?.employee_id || selectedReportEmployeeId;
    downloadAuthenticatedFile(
      `${API_BASE_URL}/api/employees/${selectedReportEmployeeId}/attendance/excel?month=${selectedMonth}`,
      `Employee_Report_${empCode}_${selectedMonth}.xlsx`
    );
  };

  const handleExportEmployeeYearlyExcel = (year: number) => {
    if (!selectedReportEmployeeId) return;
    const emp = employees.find((e) => e.id === selectedReportEmployeeId);
    const empCode = emp?.employee_id || selectedReportEmployeeId;
    downloadAuthenticatedFile(
      `${API_BASE_URL}/api/employees/${selectedReportEmployeeId}/yearly/excel?year=${year}`,
      `Employee_Yearly_Report_${empCode}_${year}.xlsx`
    );
  };

  const handleExportEmployeePdf = () => {
    if (!selectedReportEmployeeId) return;
    const emp = employees.find((e) => e.id === selectedReportEmployeeId);
    const empCode = emp?.employee_id || selectedReportEmployeeId;
    downloadAuthenticatedFile(
      `${API_BASE_URL}/api/employees/${selectedReportEmployeeId}/attendance/pdf?month=${selectedMonth}`,
      `Employee_Report_${empCode}_${selectedMonth}.pdf`
    );
  };

  const handleExportEmployeeYearlyPdf = (year: number) => {
    if (!selectedReportEmployeeId) return;
    const emp = employees.find((e) => e.id === selectedReportEmployeeId);
    const empCode = emp?.employee_id || selectedReportEmployeeId;
    downloadAuthenticatedFile(
      `${API_BASE_URL}/api/employees/${selectedReportEmployeeId}/yearly/pdf?year=${year}`,
      `Employee_Yearly_Report_${empCode}_${year}.pdf`
    );
  };

  if (authLoading) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#090b10] text-slate-400 gap-4">
        <RefreshCw className="h-10 w-10 animate-spin text-amber-500" />
        <p className="text-sm font-semibold tracking-wide">Validating gateway credentials...</p>
      </div>
    );
  }

  if (!token || !currentUser) {
    return <LoginView onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#080b11] text-slate-100 font-sans">
      
      {/* SIDEBAR NAVIGATION */}
      <Sidebar 
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
        selectedMonth={selectedMonth}
        setSelectedMonth={setSelectedMonth}
        isCycleLocked={isCycleLocked}
        currentUser={currentUser}
        onLogout={handleLogout}
      />

      {/* MAIN CONTAINER */}
      <main className="flex-1 p-[10px] sm:p-6 md:p-8 md:ml-16 md:mr-16 lg:ml-0 lg:mr-0 overflow-y-auto">
        
        {/* TOAST ALERTS */}
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[100] w-[calc(100%-2rem)] max-w-lg space-y-3 pointer-events-none">
          {errorMsg && (
            <div className="p-4 bg-rose-950/85 backdrop-blur-md border border-rose-500/30 text-rose-200 rounded-2xl flex items-center space-x-3 shadow-2xl shadow-rose-950/40 animate-fade-in pointer-events-auto">
              <AlertTriangle className="h-5 w-5 text-rose-400 flex-shrink-0" />
              <span className="text-sm font-medium">{errorMsg}</span>
            </div>
          )}
          
          {successMsg && (
            <div className="p-4 bg-emerald-950/85 backdrop-blur-md border border-emerald-500/30 text-emerald-200 rounded-2xl flex items-center space-x-3 shadow-2xl shadow-emerald-950/40 animate-fade-in pointer-events-auto">
              <Check className="h-5 w-5 text-emerald-400 flex-shrink-0" />
              <span className="text-sm font-medium">{successMsg}</span>
            </div>
          )}
        </div>

        {/* TAB CONTENTS */}

        {/* 1. DASHBOARD VIEW */}
        {activeTab === 'dashboard' && (
          <DashboardView 
            selectedMonth={selectedMonth}
            summary={summary}
            isCycleLocked={isCycleLocked}
            handleLockCycle={handleLockCycle}
            handleExportExcel={handleExportExcel}
            handleExportPdf={handleExportPdf}
          />
        )}

        {/* 2. ATTENDANCE ENTRY LEDGER */}
        {activeTab === 'attendance' && (
          <AttendanceLedgerView 
            selectedDate={selectedDate}
            setSelectedDate={setSelectedDate}
            isCycleLocked={isCycleLocked}
            loading={loading}
            employees={employees}
            attendance={attendance}
            advances={advances}
            handleAttendanceChange={handleAttendanceChange}
            handleDeleteExtraWork={handleDeleteExtraWork}
            handleOpenExtraWork={handleOpenExtraWork}
            handleOpenAdvance={handleOpenAdvanceModal}
            handleDeleteAdvance={handleDeleteAdvance}
            onOnboardEmployee={() => {
              setNewEmpId(getNextEmployeeIdPreview());
              setNewEmpName('');
              setNewEmpRate(20.00);
              setNewEmpStatus(true);
              setShowAddEmpModal(true);
            }}
            onOpenMonthlySnapshot={() => setActiveTab('monthly_snapshot')}
            onEditEmployee={handleOpenEditEmployee}
            onViewEmployeeLogs={(empId) => {
              setSelectedReportEmployeeId(empId);
              setActiveTab('emp_reports');
            }}
          />
        )}

        {/* 2.5 MONTHLY SNAPSHOT (ALL EMPLOYEES) */}
        {activeTab === 'monthly_snapshot' && (
          <MonthlySnapshotView
            selectedMonth={selectedMonth}
            setSelectedMonth={setSelectedMonth}
            summary={summary}
            isCycleLocked={isCycleLocked}
            loading={loading}
            onViewEmployeeLogs={(empId) => {
              setSelectedReportEmployeeId(empId);
              setActiveTab('emp_reports');
            }}
            onBackToAttendance={() => setActiveTab('attendance')}
          />
        )}

        {/* 3. EMPLOYEE MONTHLY DRILL-DOWN REPORT */}
        {activeTab === 'emp_reports' && (
          <EmployeeDailyLogsView 
            employees={employees}
            selectedMonth={selectedMonth}
            setSelectedMonth={setSelectedMonth}
            selectedReportEmployeeId={selectedReportEmployeeId}
            setSelectedReportEmployeeId={setSelectedReportEmployeeId}
            reportLoading={reportLoading}
            employeeReport={employeeReport}
            isCycleLocked={isCycleLocked}
            handleSaveConsistencyBonus={handleSaveConsistencyBonus}
            handleExportEmployeeExcel={handleExportEmployeeExcel}
            handleExportEmployeeYearlyExcel={handleExportEmployeeYearlyExcel}
            handleExportEmployeePdf={handleExportEmployeePdf}
            handleExportEmployeeYearlyPdf={handleExportEmployeeYearlyPdf}
            onEditEmployee={handleOpenEditEmployee}
            onBackToAttendance={() => setActiveTab('attendance')}
          />
        )}

        {/* 7. PADDY PROCUREMENT & SUPPLIER MANAGEMENT */}
        {(activeTab === 'paddy_vendors' || activeTab === 'paddy_compare') && (
          <PaddyVendorsView 
            isCompareMode={activeTab === 'paddy_compare'}
            onToggleCompareMode={(compare) => setActiveTab(compare ? 'paddy_compare' : 'paddy_vendors')}
            addMutationLog={addMutationLog}
            showToast={showToast}
          />
        )}

        {/* 7.5 STANDALONE BUSINESS EXPENSES */}
        {activeTab === 'expenses' && (
          <ExpensesView
            selectedMonth={selectedMonth}
            setSelectedMonth={setSelectedMonth}
            addMutationLog={addMutationLog}
            showToast={showToast}
          />
        )}

        {/* 8. FRONTEND-ONLY SYSTEM DOCS */}
        {activeTab === 'docs' && <DocsView />}

      </main>

      {/* RIGHT AUDIT SIDEBAR */}
      <ActivitySidebar 
        logs={activityLogs} 
        onClearLogs={handleClearLogs} 
      />

      {/* --- MODAL DIALOGS --- */}

      {/* 1. Add Employee Modal */}
      <AddEmployeeModal 
        show={showAddEmpModal}
        onClose={() => setShowAddEmpModal(false)}
        newEmpId={newEmpId}
        newEmpName={newEmpName}
        setNewEmpName={setNewEmpName}
        newEmpRate={newEmpRate}
        setNewEmpRate={setNewEmpRate}
        newEmpStatus={newEmpStatus}
        setNewEmpStatus={setNewEmpStatus}
        onSubmit={handleAddEmployee}
      />

      {/* 2. Edit Employee Modal */}
      <EditEmployeeModal
        show={showEditEmpModal}
        onClose={() => {
          setShowEditEmpModal(false);
          setEditingEmp(null);
          setEditConsistencyBonus('');
        }}
        currentEmp={editingEmp}
        newEmpName={newEmpName}
        setNewEmpName={setNewEmpName}
        newEmpRate={newEmpRate}
        setNewEmpRate={setNewEmpRate}
        newEmpStatus={newEmpStatus}
        setNewEmpStatus={setNewEmpStatus}
        selectedMonth={selectedMonth}
        isCycleLocked={isCycleLocked}
        consistencyBonus={editConsistencyBonus}
        setConsistencyBonus={setEditConsistencyBonus}
        onSubmit={handleUpdateEmployee}
      />

      {/* 3. Add Extra Work Tag Modal */}
      <AddExtraWorkModal 
        show={showExtraWorkModal}
        onClose={() => setShowExtraWorkModal(false)}
        availableTags={availableExtraWorkTags}
        extraWorkTag={extraWorkTag}
        setExtraWorkTag={setExtraWorkTag}
        customTag={customTag}
        setCustomTag={setCustomTag}
        extraWorkAmount={extraWorkAmount}
        setExtraWorkAmount={setExtraWorkAmount}
        extraWorkDesc={extraWorkDesc}
        setExtraWorkDesc={setExtraWorkDesc}
        onSubmit={handleAddExtraWork}
      />

      {/* 4. Add Cash Advance Tag Modal */}
      <AddAdvanceModal
        show={showAdvanceModal}
        onClose={() => setShowAdvanceModal(false)}
        availableTags={availableAdvanceTags}
        advTag={advTag}
        setAdvTag={setAdvTag}
        advCustomTag={advCustomTag}
        setAdvCustomTag={setAdvCustomTag}
        advAmount={advAmount}
        setAdvAmount={setAdvAmount}
        advDesc={advDesc}
        setAdvDesc={setAdvDesc}
        onSubmit={handleAddAdvanceSubmit}
      />
    </div>
  );
}
