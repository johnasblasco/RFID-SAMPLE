import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Scan,
  Clock,
  CheckCircle2,
  XCircle,
  User,
  BookOpen,
  Hash,
  Users,
  Radio,
  Waves,
  Fingerprint,
  ChevronLeft,
  AlertTriangle,
  Info,
  Shield,
  Cpu
} from "lucide-react";
import { attendanceService, dashboardService, studentService } from '@/services/api';
import type { Student } from '@/services/api';

// Utility function for class names
function cn(...classes: string[]) {
  return classes.filter(Boolean).join(' ');
}

const Kiosk = () => {
  const [rfid, setRfid] = useState('');
  const [lastStudent, setLastStudent] = useState<Student | null>(null);
  const [scanStatus, setScanStatus] = useState<'idle' | 'success' | 'error' | 'processing'>('idle');
  const [message, setMessage] = useState('Tap your 13.56MHz RFID card');
  const [currentTime, setCurrentTime] = useState(new Date());
  const [stats, setStats] = useState({
    total_students: 0,
    active_students: 0,
    total_scans_today: 0,
    present_today: 0,
    absent_today: 0,
    system_uptime: '99.8%'
  });
  const [showExitButton, setShowExitButton] = useState(false);
  const [scanCountdown, setScanCountdown] = useState(5);

  // Hooks
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  // Load dashboard stats on mount
  useEffect(() => {
    loadDashboardStats();

    // Auto-hide exit button after 3 seconds
    const timer = setTimeout(() => setShowExitButton(false), 3000);
    return () => clearTimeout(timer);
  }, []);

  // Digital Clock
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Keep focus on hidden input
  useEffect(() => {
    const focusInterval = setInterval(() => {
      inputRef.current?.focus();
    }, 100);
    return () => clearInterval(focusInterval);
  }, []);

  // Auto-clear success message after countdown
  useEffect(() => {
    if (scanStatus === 'success') {
      const countdownInterval = setInterval(() => {
        setScanCountdown(prev => {
          if (prev <= 1) {
            clearInterval(countdownInterval);
            setScanStatus('idle');
            setMessage('Tap your 13.56MHz RFID card');
            setLastStudent(null);
            return 5;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(countdownInterval);
    } else {
      setScanCountdown(5);
    }
  }, [scanStatus]);

  const loadDashboardStats = async () => {
    try {
      const data = await dashboardService.getStats();
      setStats(data);
    } catch (error) {
      console.error('Failed to load dashboard stats:', error);
    }
  };

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rfid.trim()) return;

    try {
      setScanStatus('processing');
      setMessage('Processing RFID scan...');

      // Try time in first
      const timeInResponse = await attendanceService.timeIn(rfid);

      if (timeInResponse.attendance) {
        setScanStatus('success');
        setMessage(`✅ Time IN recorded at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);

        // Fetch student details
        const students = await studentService.getAllStudents();
        const student = students.find((s: Student) => s.rfid_tag_number === rfid);

        if (student) {
          setLastStudent(student);
        }

        // Refresh stats
        loadDashboardStats();
        setRfid(''); // Clear RFID input
        return;
      }

    } catch (timeInError: any) {
      // If already timed in, try time out
      if (timeInError.response?.status === 400 && timeInError.response?.data?.message?.includes('already timed in')) {
        try {
          const timeOutResponse = await attendanceService.timeOut(rfid);

          if (timeOutResponse.attendance) {
            setScanStatus('success');
            setMessage(`🔄 Time OUT recorded at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);

            // Fetch student details
            const students = await studentService.getAllStudents();
            const student = students.find((s: Student) => s.rfid_tag_number === rfid);

            if (student) {
              setLastStudent(student);
            }

            // Refresh stats
            loadDashboardStats();
            setRfid(''); // Clear RFID input
            return;
          }
        } catch (timeOutError: any) {
          handleScanError(timeOutError);
        }
      } else {
        handleScanError(timeInError);
      }
    }
  };

  const handleScanError = (error: any) => {
    console.error('Scan error:', error);
    setScanStatus('error');
    setRfid(''); // Clear RFID input on error

    if (error.response?.status === 404) {
      setMessage('❌ Student not found. Please check your RFID card.');
    } else if (error.response?.status === 400) {
      setMessage(error.response.data.message || 'Invalid scan request.');
    } else if (error.response?.status === 200 && error.response.data?.message) {
      setMessage(`ℹ️ ${error.response.data.message}`);
      setScanStatus('success');
    } else {
      setMessage('⚠️ System Error: Could not connect to server.');
    }
  };

  const handleExitKiosk = () => {
    navigate('/');
  };

  const handleScreenClick = () => {
    setShowExitButton(true);
    // Auto-hide after 3 seconds
    setTimeout(() => setShowExitButton(false), 3000);
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
  };

  return (
    <div
      className="min-h-screen bg-gray-950 text-white relative overflow-x-hidden overflow-y-auto"
      onClick={handleScreenClick}
    >
      {/* Subtle Background Pattern */}
      <div className="absolute inset-0 opacity-5">
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_30%_30%,#4f46e5,transparent_50%),radial-gradient(circle_at_70%_70%,#06b6d4,transparent_50%)]"></div>
      </div>

      {/* Hidden Input for RFID Scanner */}
      <form onSubmit={handleScan} className="opacity-0 absolute">
        <input
          ref={inputRef}
          value={rfid}
          onChange={(e) => setRfid(e.target.value)}
          autoFocus
          className="hidden"
          autoComplete="off"
          spellCheck="false"
        />
      </form>

      {/* Exit Button (Floating) */}
      <Button
        variant="outline"
        size="lg"
        className={cn(
          "fixed top-6 left-6 z-50 bg-white border-gray-300 text-gray-700 hover:bg-gray-50 hover:text-gray-900 transition-all duration-300 shadow-lg",
          showExitButton ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-full"
        )}
        onClick={handleExitKiosk}
      >
        <ChevronLeft className="mr-2 h-5 w-5" />
        Exit Kiosk
      </Button>

      {/* Header / Nav (normal layout) */}
      <header className="sticky top-0 z-40 w-full border-b border-gray-800/80 bg-gray-950/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 md:px-8">
          {/* Left: Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gray-900 border border-gray-800">
              <Radio className="h-5 w-5 text-gray-200" />
            </div>

            <div className="leading-tight">
              <div className="text-sm font-semibold text-white">RFID Attendance</div>
              <div className="text-xs text-gray-400">Kiosk Mode</div>
            </div>
          </div>

          {/* Right: Time + optional Exit */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex flex-col items-end leading-tight">
              <div className="text-sm font-mono text-white tabular-nums">
                {formatTime(currentTime)}
              </div>
              <div className="text-xs text-gray-400">
                {currentTime.toLocaleDateString([], {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                })}
              </div>
            </div>

            <Button
              variant="outline"
              className={cn(
                "border-gray-800 bg-gray-900/40 text-gray-200 hover:bg-gray-900 hover:text-white transition",
                showExitButton ? "opacity-100" : "opacity-0 pointer-events-none"
              )}
              onClick={handleExitKiosk}
            >
              <ChevronLeft className="mr-2 h-4 w-4" />
              Exit
            </Button>
          </div>
        </div>
      </header>


      {/* Main Content */}
      <div className="container mx-auto px-4 pt-6 pb-8 flex flex-col">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 flex-1">
          {/* Left Column - Stats & Info */}
          <div className="space-y-8">
            {/* Scanner Status */}
            <Card className="bg-gray-900/80 backdrop-blur-sm border-gray-800 shadow-xl">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <div className="p-3 bg-gradient-to-br from-emerald-600 to-green-600 rounded-xl">
                      <Radio className="h-6 w-6" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold">Scanner Status</h3>
                      <p className="text-sm text-gray-400">Ready to scan</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
                    <span className="text-sm text-emerald-400">Online</span>
                  </div>
                </div>

                {/* Today's Stats */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-gray-800/50 rounded-xl border border-gray-700/50">
                    <div className="flex items-center gap-3">
                      <Users className="h-5 w-5 text-blue-400" />
                      <div>
                        <p className="text-sm text-gray-400">Active Today</p>
                        <p className="text-2xl font-bold">{stats.present_today}</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-gray-800/50 rounded-xl border border-gray-700/50">
                    <div className="flex items-center gap-3">
                      <Hash className="h-5 w-5 text-emerald-400" />
                      <div>
                        <p className="text-sm text-gray-400">Scans Today</p>
                        <p className="text-2xl font-bold">{stats.total_scans_today}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Instructions */}
            <Card className="bg-gray-900/80 backdrop-blur-sm border-gray-800 shadow-xl">
              <CardHeader className="pb-4 border-b border-gray-800">
                <CardTitle className="text-xl font-semibold flex items-center gap-2">
                  <Info className="h-5 w-5 text-blue-500" />
                  How to Scan
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-4">
                  <div className="flex items-start gap-4 p-3 bg-gray-800/30 rounded-lg">
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center">
                      <span className="text-sm font-bold">1</span>
                    </div>
                    <div>
                      <h4 className="font-semibold text-gray-100">Position Card</h4>
                      <p className="text-sm text-gray-400">Hold your RFID card near the scanner</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-4 p-3 bg-gray-800/30 rounded-lg">
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center">
                      <span className="text-sm font-bold">2</span>
                    </div>
                    <div>
                      <h4 className="font-semibold text-gray-100">Wait for Beep</h4>
                      <p className="text-sm text-gray-400">Keep card steady until you hear confirmation</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-4 p-3 bg-gray-800/30 rounded-lg">
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center">
                      <span className="text-sm font-bold">3</span>
                    </div>
                    <div>
                      <h4 className="font-semibold text-gray-100">Check Status</h4>
                      <p className="text-sm text-gray-400">Verify your attendance was recorded</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Middle Column - Scanner Display */}
          <div className="lg:col-span-2">
            <Card className="h-full bg-gray-900/90 backdrop-blur-sm border-gray-800 shadow-2xl overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-blue-600/5 to-cyan-600/5"></div>

              <CardHeader className="border-b border-gray-800 relative z-10">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-3xl font-bold text-white">
                    Attendance Scanner
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
                    <span className="text-sm text-gray-400">Live</span>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-8 flex flex-col items-center justify-center min-h-[500px] relative z-10">
                {/* Scanner Visualization */}
                <div className="relative w-full max-w-2xl mx-auto">
                  {/* Scanner Device */}
                  <div className="relative mx-auto mb-12">
                    {/* Scanner Body */}
                    <div className="relative mx-auto w-80 h-48 bg-gradient-to-b from-gray-800 to-gray-900 rounded-2xl border-2 border-gray-700 shadow-2xl">
                      {/* Antenna Area */}
                      <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-b from-gray-700/30 to-transparent rounded-t-2xl">
                        {/* RF Waves Animation */}
                        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                          <div className="relative">
                            {[0, 1, 2].map((i) => (
                              <div
                                key={i}
                                className="absolute border-2 border-blue-500/30 rounded-full animate-ping"
                                style={{
                                  width: `${60 + i * 30}px`,
                                  height: `${60 + i * 30}px`,
                                  animationDelay: `${i * 200}ms`,
                                  top: `-${30 + i * 15}px`,
                                  left: `-${30 + i * 15}px`,
                                }}
                              />
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Scanner Screen */}
                      <div
                        className={cn(
                          "absolute inset-4 rounded-xl flex items-center justify-center transition-all duration-500",
                          scanStatus === "idle"
                            ? "bg-gradient-to-br from-blue-900/30 to-cyan-900/30"
                            : scanStatus === "processing"
                              ? "bg-gradient-to-br from-yellow-900/30 to-amber-900/30 animate-pulse"
                              : scanStatus === "success"
                                ? "bg-gradient-to-br from-emerald-900/30 to-green-900/30"
                                : scanStatus === "error"
                                  ? "bg-gradient-to-br from-red-900/30 to-pink-900/30"
                                  : ""
                        )}
                      >
                        <div className="text-center">
                          <Radio
                            className={cn(
                              "h-16 w-16 mx-auto mb-4 transition-all duration-500",
                              scanStatus === "idle"
                                ? "text-blue-400 animate-pulse"
                                : scanStatus === "processing"
                                  ? "text-yellow-400 animate-spin"
                                  : scanStatus === "success"
                                    ? "text-emerald-400"
                                    : scanStatus === "error"
                                      ? "text-red-400"
                                      : ""
                            )}
                          />

                          <div className="text-sm font-mono text-gray-300">
                            {scanStatus === "idle" && "READY TO SCAN"}
                            {scanStatus === "processing" && "PROCESSING..."}
                            {scanStatus === "success" && "SCAN SUCCESS"}
                            {scanStatus === "error" && "SCAN ERROR"}
                          </div>
                        </div>
                      </div>

                    </div>

                    {/* Tap Here Indicator */}
                    <div className="absolute -top-16 left-1/2 transform -translate-x-1/2">
                      <div className="flex flex-col items-center animate-bounce">
                        <Fingerprint className="h-10 w-10 text-blue-400 mb-2" />
                        <div className="bg-gradient-to-r from-blue-600 to-cyan-600 text-white px-6 py-3 rounded-full text-sm font-semibold shadow-xl">
                          TAP RFID CARD HERE
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Status Display */}
                  <div className="text-center space-y-8">
                    {scanStatus === 'idle' && (
                      <div className="space-y-6">
                        <h3 className="text-4xl font-bold mb-2 text-white">
                          Ready to Scan
                        </h3>
                        <p className="text-xl text-gray-300 max-w-md mx-auto">
                          {message}
                        </p>
                        <div className="inline-flex items-center gap-2 px-6 py-3 bg-gray-800/50 rounded-xl text-gray-300 border border-gray-700/50">
                          <Hash className="h-5 w-5" />
                          <span className="font-mono">Today's Scans: {stats.total_scans_today}</span>
                        </div>
                      </div>
                    )}

                    {scanStatus === 'processing' && (
                      <div className="space-y-6">
                        <div className="w-24 h-24 mx-auto border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin"></div>
                        <div>
                          <h3 className="text-3xl font-bold text-blue-400 mb-2">
                            Reading Card
                          </h3>
                          <p className="text-lg text-gray-300">
                            Processing RFID data...
                          </p>
                        </div>
                      </div>
                    )}

                    {scanStatus === 'success' && lastStudent && (
                      <div className="animate-in fade-in zoom-in duration-500 w-full">
                        <div className="relative mx-auto mb-8">
                          <Avatar className="w-32 h-32 border-4 border-white/10 shadow-2xl">
                            <AvatarImage
                              src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${lastStudent.first_name}${lastStudent.last_name}&backgroundType=gradientLinear`}
                            />
                            <AvatarFallback className="bg-gradient-to-br from-blue-600 to-cyan-600 text-3xl text-white">
                              {lastStudent.first_name[0]}{lastStudent.last_name[0]}
                            </AvatarFallback>
                          </Avatar>
                          <div className="absolute -top-2 -right-2">
                            <div className="p-3 bg-gradient-to-br from-emerald-600 to-green-600 rounded-full shadow-xl">
                              <CheckCircle2 className="h-6 w-6 text-white" />
                            </div>
                          </div>
                        </div>

                        <h2 className="text-3xl font-bold mb-2 text-white">
                          {lastStudent.first_name} {lastStudent.last_name}
                        </h2>
                        <p className="text-lg text-gray-300 mb-6 font-mono">{lastStudent.student_number}</p>

                        <div className="grid grid-cols-2 gap-4 mb-8 max-w-md mx-auto">
                          <div className="bg-gray-800/50 rounded-xl p-4 border border-gray-700/50">
                            <div className="flex items-center mb-2">
                              <BookOpen className="h-5 w-5 text-blue-400 mr-2" />
                              <span className="text-sm font-medium text-gray-300">Course</span>
                            </div>
                            <p className="text-base font-semibold text-white">{lastStudent.course_name}</p>
                          </div>
                          <div className="bg-gray-800/50 rounded-xl p-4 border border-gray-700/50">
                            <div className="flex items-center mb-2">
                              <User className="h-5 w-5 text-cyan-400 mr-2" />
                              <span className="text-sm font-medium text-gray-300">Section</span>
                            </div>
                            <p className="text-base font-semibold text-white">{lastStudent.section_name}</p>
                          </div>
                        </div>

                        <Alert className="bg-gradient-to-r from-emerald-600/20 to-green-600/20 border-emerald-600/30 shadow-lg">
                          <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                          <AlertTitle className="text-emerald-300 font-semibold">Attendance Recorded</AlertTitle>
                          <AlertDescription className="text-emerald-100">
                            {message}
                            <div className="mt-2 text-sm text-emerald-200">
                              Returning to scan in {scanCountdown}s
                            </div>
                          </AlertDescription>
                        </Alert>
                      </div>
                    )}

                    {scanStatus === 'error' && (
                      <div className="animate-in fade-in zoom-in duration-300 text-center space-y-8">
                        <div className="w-32 h-32 mx-auto bg-gradient-to-br from-red-600/10 to-red-700/10 rounded-full flex items-center justify-center border-2 border-red-500/30">
                          <XCircle className="w-20 h-20 text-red-400" />
                        </div>
                        <div className="space-y-4">
                          <h3 className="text-3xl font-bold text-red-400">Scan Failed</h3>
                          <p className="text-lg text-gray-300 max-w-md mx-auto">{message}</p>
                        </div>
                        <Button
                          onClick={() => {
                            setScanStatus('idle');
                            setMessage('Tap your 13.56MHz RFID card');
                          }}
                          className="bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white text-lg py-6 px-8 shadow-xl hover:shadow-2xl transition-all"
                        >
                          <Scan className="mr-3 h-5 w-5" />
                          Try Again
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-8 text-center">
          <div className="inline-flex items-center gap-6 px-6 py-3 bg-gray-900/80 backdrop-blur-sm rounded-xl border border-gray-800">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
              <span className="text-sm text-gray-300">Scanner Active</span>
            </div>
            <div className="h-4 w-px bg-gray-700"></div>
            <span className="text-sm text-gray-400">Touch anywhere to show exit</span>
            <div className="h-4 w-px bg-gray-700"></div>
            <span className="text-sm text-gray-400">System Uptime: <span className="text-emerald-400">{stats.system_uptime}</span></span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Kiosk;