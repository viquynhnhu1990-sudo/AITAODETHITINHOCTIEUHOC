import React, { useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Upload, 
  Brain, 
  BarChart3, 
  FileText, 
  Plus, 
  Settings, 
  Save, 
  Edit3, 
  Trash2, 
  ChevronDown, 
  ChevronUp, 
  CheckCircle2, 
  AlertCircle,
  LogOut,
  Key,
  BookOpen,
  Calendar,
  Layers,
  FileSpreadsheet,
  Printer
} from 'lucide-react';
import { GoogleGenAI } from "@google/genai";
import { generateExamPrompt, examSchema } from './services/geminiService';
import { cn } from './lib/utils';

// --- Types ---
type Grade = '3' | '4' | '5';
type Period = 'Cuối kì I' | 'Cuối năm';
type Structure = '1' | '2';

interface MatrixConfig {
  tnRatio: number;
  vdRatio: number;
  mcCount: number;
  tfCount: number;
  matchCount: number;
  fillCount: number;
  essayNB: number;
  essayTH: number;
  essayVD: number;
  practiceCount: number;
}

interface ExamQuestion {
  id: number;
  points: number;
  type: 'mc' | 'tf' | 'match' | 'fill' | 'essay' | 'practice';
  content: string;
  subQuestions?: {
    label: string;
    content: string;
    options?: string[];
    answer?: string;
  }[];
  options?: string[];
  answer?: string;
}

interface ExamSection {
  title: string;
  questions: ExamQuestion[];
}

interface ExamData {
  header: {
    ubnd: string;
    school: string;
    title: string;
    subject: string;
    year: string;
    time: string;
  };
  sections: ExamSection[];
}

// --- Components ---

const Footer = () => (
  <footer className="bg-blue-700 text-white py-8 px-4 mt-auto border-t border-blue-600 no-print">
    <div className="max-w-6xl mx-auto flex flex-col items-center text-center space-y-2">
      <div className="flex items-center space-x-2 mb-2">
        <Brain className="w-8 h-8" />
        <div className="footer-title text-2xl font-bold tracking-tight">AI TẠO ĐỀ TIN HỌC</div>
      </div>
      <div className="footer-desc text-blue-100">
        Hệ thống hỗ trợ tạo đề kiểm tra Tin học Tiểu học bằng Trí tuệ Nhân tạo
      </div>
      <div className="footer-author text-blue-200">
        © 2026 Phát triển bởi <strong>Vi Quỳnh Như</strong>
      </div>
      <div className="footer-school text-blue-200">
        Trường PTDTBT Tiểu học Chí Cà – Xín Mần – Tuyên Quang
        <br />
        SĐT: 0366 773 888
      </div>
      <div className="mt-4 flex items-center space-x-2 bg-blue-800/50 px-4 py-2 rounded-full text-sm font-medium border border-blue-500/30 italic">
        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
        <span>"AI trong tay - tạo đề dễ ngay"</span>
      </div>
    </div>
  </footer>
);

export default function App() {
  const [apiKey, setApiKey] = useState<string>(localStorage.getItem('gemini_api_key') || '');
  const [isLoggedIn, setIsLoggedIn] = useState(!!apiKey);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'upload' | 'generate' | 'analyze' | 'preview'>('dashboard');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Config State
  const [grade, setGrade] = useState<Grade>('3');
  const [period, setPeriod] = useState<Period>('Cuối kì I');
  const [bookSet, setBookSet] = useState('Kết nối tri thức');
  const [structure, setStructure] = useState<Structure>('1');
  const [showMatrix, setShowMatrix] = useState(false);
  const [matrix, setMatrix] = useState<MatrixConfig>({
    tnRatio: 60,
    vdRatio: 40,
    mcCount: 4,
    tfCount: 1,
    matchCount: 1,
    fillCount: 1,
    essayNB: 1,
    essayTH: 1,
    essayVD: 1,
    practiceCount: 1
  });

  const [files, setFiles] = useState<File[]>([]);
  const [examData, setExamData] = useState<ExamData | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [showAnswerKey, setShowAnswerKey] = useState(false);

  const updateExamData = (sectionIdx: number, qIdx: number, field: string, value: any, subIdx?: number, optIdx?: number) => {
    if (!examData) return;
    const newData = JSON.parse(JSON.stringify(examData));
    const question = newData.sections[sectionIdx].questions[qIdx];

    if (subIdx !== undefined && question.subQuestions) {
      if (field === 'subContent') {
        question.subQuestions[subIdx].content = value;
      } else if (field === 'subOption' && optIdx !== undefined && question.subQuestions[subIdx].options) {
        question.subQuestions[subIdx].options[optIdx] = value;
      }
    } else if (optIdx !== undefined && question.options) {
      question.options[optIdx] = value;
    } else {
      question[field] = value;
    }
    setExamData(newData);
  };

  const downloadAnswerKey = () => {
    if (!examData) return;
    let content = `HƯỚNG DẪN CHẤM VÀ ĐÁP ÁN\n`;
    content += `MÔN: TIN HỌC - LỚP ${grade}\n`;
    content += `${period.toUpperCase()}\n\n`;
    content += `Câu\tĐáp án / Hướng dẫn chấm\tĐiểm\n`;
    content += `--------------------------------------------------\n`;

    examData.sections.forEach(section => {
      section.questions.forEach(q => {
        let answerText = "";
        if (q.type === 'mc' && q.subQuestions) {
          answerText = q.subQuestions.map((sub: any) => `${sub.label}. ${sub.answer}`).join('; ');
        } else if (q.type === 'tf') {
          answerText = q.answer || "";
        } else if (q.type === 'match') {
          answerText = q.answer || "";
        } else if (q.type === 'fill') {
          answerText = q.answer || "";
        } else if (q.type === 'essay' || q.type === 'practice') {
          answerText = q.answer || "Hướng dẫn chấm chi tiết...";
        } else {
          answerText = q.answer || "";
        }
        content += `${q.id}\t${answerText}\t${q.points}\n`;
      });
    });

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Dap_an_Tin_hoc_Lop_${grade}_${period.replace(/\s+/g, '_')}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (apiKey.trim()) {
      localStorage.setItem('gemini_api_key', apiKey);
      setIsLoggedIn(true);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('gemini_api_key');
    setApiKey('');
    setIsLoggedIn(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFiles(prev => [...prev, ...Array.from(e.target.files!)]);
    }
  };

  const generateAIExam = async () => {
    setLoading(true);
    setError(null);
    try {
      const ai = new GoogleGenAI({ apiKey });
      const fileContext = files.length > 0 
        ? `Sử dụng nội dung từ các tài liệu đã tải lên: ${files.map(f => f.name).join(', ')}. Hãy tạo câu hỏi bám sát kiến thức trong các tài liệu này.`
        : "Tài liệu tham khảo từ chương trình chuẩn của bộ sách đã chọn.";

      const model = ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: generateExamPrompt({ grade, period, structure, matrix, bookSet }, fileContext),
        config: {
          responseMimeType: "application/json",
          responseSchema: examSchema as any
        }
      });

      const response = await model;
      const data = JSON.parse(response.text || '{}');
      setExamData(data);
      setActiveTab('preview');
    } catch (err: any) {
      setError(err.message || "Có lỗi xảy ra khi tạo đề");
    } finally {
      setLoading(false);
    }
  };

  const saveToGoogleSheets = () => {
    alert("Đang lưu đề vào Google Sheets... (Tính năng mô phỏng)");
  };

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-blue-900 flex items-center justify-center p-4 font-sans">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-3xl shadow-2xl p-8 w-full max-w-md border border-blue-200"
        >
          <div className="text-center mb-8">
            <div className="bg-blue-100 w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Brain className="w-12 h-12 text-blue-600" />
            </div>
            <h1 className="text-3xl font-bold text-blue-900 mb-2">AI TẠO ĐỀ TIN HỌC</h1>
            <p className="text-gray-500">Vui lòng nhập mã API cá nhân để bắt đầu</p>
          </div>
          
          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-2">
              <label className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <Key className="w-4 h-4" /> Gemini API Key
              </label>
              <input 
                type="password" 
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Nhập mã API của bạn..."
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                required
              />
            </div>
            <button 
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-xl shadow-lg shadow-blue-200 transition-all flex items-center justify-center gap-2"
            >
              Đăng nhập <CheckCircle2 className="w-5 h-5" />
            </button>
          </form>
          
          <div className="mt-8 text-center text-xs text-gray-400 italic">
            "AI trong tay - tạo đề dễ ngay"
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-blue-50 flex flex-col font-sans text-gray-900">
      {/* Header */}
      <header className="bg-blue-600 text-white shadow-lg sticky top-0 z-50 no-print">
        <div className="max-w-7xl mx-auto px-4 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => setActiveTab('dashboard')}>
            <div className="bg-white p-2 rounded-xl">
              <Brain className="w-8 h-8 text-blue-600" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">AI TẠO ĐỀ TIN HỌC</h1>
              <p className="text-[10px] text-blue-100 uppercase tracking-widest font-semibold">Primary IT Exam Generator</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <button 
              onClick={handleLogout}
              className="flex items-center gap-2 px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
            >
              <LogOut className="w-4 h-4" /> Đăng xuất
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow max-w-7xl w-full mx-auto p-4 md:p-8">
        <AnimatePresence mode="wait">
          {activeTab === 'dashboard' && (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-8"
            >
              <DashboardButton 
                icon={<Upload className="w-10 h-10" />}
                title="📥 Tải tài liệu"
                desc="Word, PDF, Excel, Video..."
                color="bg-emerald-500"
                onClick={() => setActiveTab('upload')}
              />
              <DashboardButton 
                icon={<Brain className="w-10 h-10" />}
                title="🧠 Tạo đề bằng AI"
                desc="Tự động theo cấu trúc"
                color="bg-blue-600"
                onClick={() => setActiveTab('generate')}
              />
              <DashboardButton 
                icon={<BarChart3 className="w-10 h-10" />}
                title="📊 Phân tích kết quả"
                desc="Thống kê & Đánh giá"
                color="bg-amber-500"
                onClick={() => setActiveTab('analyze')}
              />
            </motion.div>
          )}

          {activeTab === 'upload' && (
            <motion.div 
              key="upload"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-white rounded-3xl shadow-xl p-8 max-w-4xl mx-auto"
            >
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-2xl font-bold text-blue-900 flex items-center gap-2">
                  <Upload className="w-6 h-6" /> Tải tài liệu làm nguồn tạo đề
                </h2>
                <button onClick={() => setActiveTab('dashboard')} className="text-gray-400 hover:text-gray-600">
                  Quay lại
                </button>
              </div>

              <div className="border-2 border-dashed border-blue-200 rounded-3xl p-12 text-center hover:border-blue-400 transition-all cursor-pointer bg-blue-50/30 group">
                <input type="file" multiple onChange={handleFileUpload} className="hidden" id="file-upload" />
                <label htmlFor="file-upload" className="cursor-pointer">
                  <div className="bg-white w-20 h-20 rounded-2xl shadow-md flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                    <Plus className="w-10 h-10 text-blue-600" />
                  </div>
                  <p className="text-lg font-semibold text-blue-900">Kéo thả hoặc nhấp để tải lên</p>
                  <p className="text-sm text-gray-500 mt-2">Hỗ trợ: .docx, .pdf, .xlsx, .pptx, .mp4</p>
                </label>
              </div>

              {files.length > 0 && (
                <div className="mt-8 space-y-3">
                  <h3 className="font-bold text-gray-700">Tài liệu đã tải ({files.length})</h3>
                  {files.map((f, i) => (
                    <div key={i} className="flex items-center justify-between bg-gray-50 p-4 rounded-xl border border-gray-100">
                      <div className="flex items-center gap-3">
                        <FileText className="w-5 h-5 text-blue-500" />
                        <span className="text-sm font-medium">{f.name}</span>
                      </div>
                      <button onClick={() => setFiles(files.filter((_, idx) => idx !== i))} className="text-red-400 hover:text-red-600">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              
              <div className="mt-10 flex justify-end">
                <button 
                  onClick={() => setActiveTab('generate')}
                  className="bg-blue-600 text-white px-8 py-3 rounded-xl font-bold shadow-lg hover:bg-blue-700 transition-all"
                >
                  Tiếp tục tạo đề
                </button>
              </div>
            </motion.div>
          )}

          {activeTab === 'generate' && (
            <motion.div 
              key="generate"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-4xl mx-auto space-y-6"
            >
              <div className="bg-white rounded-3xl shadow-xl p-8">
                <h2 className="text-2xl font-bold text-blue-900 mb-8 flex items-center gap-2">
                  <Settings className="w-6 h-6" /> Cấu hình đề thi
                </h2>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-600 flex items-center gap-2">
                      <BookOpen className="w-4 h-4" /> Bộ sách
                    </label>
                    <select 
                      value={bookSet}
                      onChange={(e) => setBookSet(e.target.value)}
                      className="w-full p-3 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option>Kết nối tri thức</option>
                      <option>Cánh diều</option>
                      <option>Chân trời sáng tạo</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-600 flex items-center gap-2">
                      <Layers className="w-4 h-4" /> Lớp
                    </label>
                    <div className="flex gap-2">
                      {['3', '4', '5'].map(l => (
                        <button 
                          key={l}
                          onClick={() => setGrade(l as Grade)}
                          className={cn(
                            "flex-1 py-3 rounded-xl font-bold transition-all",
                            grade === l ? "bg-blue-600 text-white shadow-md" : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                          )}
                        >
                          Lớp {l}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-600 flex items-center gap-2">
                      <Calendar className="w-4 h-4" /> Thời điểm
                    </label>
                    <div className="flex gap-2">
                      {['Cuối kì I', 'Cuối năm'].map(p => (
                        <button 
                          key={p}
                          onClick={() => setPeriod(p as Period)}
                          className={cn(
                            "flex-1 py-3 rounded-xl font-bold transition-all text-sm",
                            period === p ? "bg-blue-600 text-white shadow-md" : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                          )}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-600 flex items-center gap-2">
                      <Settings className="w-4 h-4" /> Cấu trúc đề
                    </label>
                    <select 
                      value={structure}
                      onChange={(e) => setStructure(e.target.value as Structure)}
                      className="w-full p-3 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="1">Cấu trúc 1 (Mặc định)</option>
                      <option value="2">Cấu trúc 2 (Tùy chỉnh ma trận)</option>
                    </select>
                  </div>
                </div>

                {/* Integrated Upload Section */}
                <div className="mt-8 border-t border-gray-100 pt-6">
                  <label className="text-sm font-bold text-gray-600 flex items-center gap-2 mb-4">
                    <Upload className="w-4 h-4" /> Tải tài liệu nguồn (Tùy chọn)
                  </label>
                  <div className="flex flex-col md:flex-row gap-4 items-start">
                    <div className="flex-grow w-full">
                      <div className="border-2 border-dashed border-blue-100 rounded-2xl p-6 text-center hover:border-blue-300 transition-all cursor-pointer bg-blue-50/20 group relative">
                        <input type="file" multiple onChange={handleFileUpload} className="absolute inset-0 opacity-0 cursor-pointer" id="inline-file-upload" />
                        <div className="flex flex-col items-center">
                          <Plus className="w-8 h-8 text-blue-400 mb-2 group-hover:scale-110 transition-transform" />
                          <p className="text-sm font-medium text-blue-800">Nhấp hoặc kéo thả file vào đây</p>
                          <p className="text-[10px] text-gray-400 mt-1">Hỗ trợ: .docx, .pdf, .xlsx, .pptx</p>
                        </div>
                      </div>
                    </div>
                    {files.length > 0 && (
                      <div className="w-full md:w-64 space-y-2 max-h-32 overflow-y-auto pr-2">
                        {files.map((f, i) => (
                          <div key={i} className="flex items-center justify-between bg-gray-50 p-2 rounded-lg border border-gray-100 text-[10px]">
                            <div className="flex items-center gap-2 truncate">
                              <FileText className="w-3 h-3 text-blue-500" />
                              <span className="truncate">{f.name}</span>
                            </div>
                            <button onClick={() => setFiles(files.filter((_, idx) => idx !== i))} className="text-red-400 hover:text-red-600">
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <p className="text-[10px] text-gray-500 mt-2 italic">
                    * AI sẽ ưu tiên sử dụng kiến thức từ các tài liệu bạn tải lên để tạo câu hỏi.
                  </p>
                </div>

                {/* Matrix Section - Hidden by default */}
                <div className="mt-8 border-t border-gray-100 pt-6">
                  <button 
                    onClick={() => setShowMatrix(!showMatrix)}
                    className="flex items-center gap-2 text-blue-600 font-bold hover:text-blue-700 transition-colors"
                  >
                    {showMatrix ? <ChevronUp /> : <ChevronDown />} 
                    {structure === '1' ? 'Xem ma trận mặc định' : 'Thiết lập ma trận chi tiết'}
                  </button>

                  <AnimatePresence>
                    {showMatrix && (
                      <motion.div 
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden mt-4"
                      >
                        <div className="bg-blue-50 rounded-2xl p-6 grid grid-cols-1 md:grid-cols-2 gap-6 border border-blue-100">
                          <div className="space-y-4">
                            <h4 className="font-bold text-blue-800 border-b border-blue-200 pb-2">Tỉ lệ mức độ</h4>
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium">Trắc nghiệm (%)</span>
                              <input 
                                type="number" 
                                value={matrix.tnRatio}
                                onChange={(e) => setMatrix({...matrix, tnRatio: Number(e.target.value)})}
                                className="w-20 p-2 rounded-lg border border-blue-200 outline-none"
                                disabled={structure === '1'}
                              />
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium">Vận dụng (%)</span>
                              <input 
                                type="number" 
                                value={matrix.vdRatio}
                                onChange={(e) => setMatrix({...matrix, vdRatio: Number(e.target.value)})}
                                className="w-20 p-2 rounded-lg border border-blue-200 outline-none"
                                disabled={structure === '1'}
                              />
                            </div>
                          </div>

                          <div className="space-y-4">
                            <h4 className="font-bold text-blue-800 border-b border-blue-200 pb-2">Số lượng câu TN</h4>
                            <div className="grid grid-cols-2 gap-4">
                              <MatrixInput label="Nhiều lựa chọn" value={matrix.mcCount} onChange={(v) => setMatrix({...matrix, mcCount: v})} disabled={structure === '1'} />
                              <MatrixInput label="Đúng / Sai" value={matrix.tfCount} onChange={(v) => setMatrix({...matrix, tfCount: v})} disabled={structure === '1'} />
                              <MatrixInput label="Nối cột" value={matrix.matchCount} onChange={(v) => setMatrix({...matrix, matchCount: v})} disabled={structure === '1'} />
                              <MatrixInput label="Điền khuyết" value={matrix.fillCount} onChange={(v) => setMatrix({...matrix, fillCount: v})} disabled={structure === '1'} />
                            </div>
                          </div>

                          <div className="space-y-4 md:col-span-2">
                            <h4 className="font-bold text-blue-800 border-b border-blue-200 pb-2">Số lượng câu Tự luận & Thực hành</h4>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                              <MatrixInput label="Nhận biết" value={matrix.essayNB} onChange={(v) => setMatrix({...matrix, essayNB: v})} disabled={structure === '1'} />
                              <MatrixInput label="Thông hiểu" value={matrix.essayTH} onChange={(v) => setMatrix({...matrix, essayTH: v})} disabled={structure === '1'} />
                              <MatrixInput label="Vận dụng" value={matrix.essayVD} onChange={(v) => setMatrix({...matrix, essayVD: v})} disabled={structure === '1'} />
                              <MatrixInput label="Thực hành" value={matrix.practiceCount} onChange={(v) => setMatrix({...matrix, practiceCount: v})} disabled={structure === '1'} />
                            </div>
                          </div>

                          <div className="md:col-span-2 bg-blue-600 text-white p-4 rounded-xl flex items-center justify-between shadow-inner">
                            <div className="flex items-center gap-2">
                              <BarChart3 className="w-5 h-5" />
                              <span className="font-bold">Tổng điểm dự kiến:</span>
                            </div>
                            <div className="text-2xl font-black">
                              {(
                                matrix.mcCount * 0.5 + 
                                matrix.tfCount * 1 + 
                                matrix.matchCount * 1 + 
                                matrix.fillCount * 1 + 
                                matrix.essayNB * 1 + 
                                matrix.essayTH * 1 + 
                                matrix.essayVD * 1 + 
                                matrix.practiceCount * (grade === '3' ? 1 : grade === '4' ? 2 : 2)
                              ).toFixed(1)} / 10
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="mt-10 flex flex-col items-center gap-4">
                  <button 
                    onClick={generateAIExam}
                    disabled={loading}
                    className={cn(
                      "w-full md:w-auto px-12 py-4 rounded-2xl font-bold text-lg shadow-xl transition-all flex items-center justify-center gap-3",
                      loading ? "bg-gray-400 cursor-not-allowed" : "bg-blue-600 hover:bg-blue-700 text-white scale-105 hover:scale-110"
                    )}
                  >
                    {loading ? (
                      <>
                        <div className="w-6 h-6 border-4 border-white border-t-transparent rounded-full animate-spin" />
                        Đang phân tích & tạo đề...
                      </>
                    ) : (
                      <>
                        <Brain className="w-6 h-6" /> Tạo đề bằng AI
                      </>
                    )}
                  </button>
                  {error && (
                    <div className="flex items-center gap-2 text-red-500 text-sm font-medium bg-red-50 px-4 py-2 rounded-lg border border-red-100">
                      <AlertCircle className="w-4 h-4" /> {error}
                    </div>
                  )}

                  <div className="mt-12 p-6 bg-amber-50 rounded-2xl border border-amber-100 space-y-4">
                    <h3 className="font-bold text-amber-800 flex items-center gap-2">
                      <AlertCircle className="w-5 h-5" /> Mẹo để có đề thi tốt nhất:
                    </h3>
                    <ul className="text-sm text-amber-900 space-y-2 list-disc pl-5">
                      <li><strong>Tải tài liệu nguồn:</strong> Hãy tải lên file Word hoặc PDF nội dung bài học để AI bám sát chương trình của bạn.</li>
                      <li><strong>Chọn đúng bộ sách:</strong> Mỗi bộ sách (Kết nối, Cánh diều...) có lộ trình kiến thức khác nhau.</li>
                      <li><strong>Kiểm tra ma trận:</strong> Nếu muốn số lượng câu hỏi chính xác, hãy sử dụng "Cấu trúc 2" để tùy chỉnh.</li>
                      <li><strong>Chỉnh sửa sau khi tạo:</strong> Bạn có thể dùng nút "Chỉnh sửa nội dung" ở trang xem trước để sửa nhanh các lỗi nhỏ.</li>
                    </ul>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'preview' && examData && (
            <motion.div 
              key="preview"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="max-w-5xl mx-auto space-y-8"
            >
              <div className="flex items-center justify-between bg-white p-4 rounded-2xl shadow-md sticky top-24 z-40 no-print">
                <div className="flex gap-2">
                  <button 
                    onClick={() => setActiveTab('generate')}
                    className="px-4 py-2 rounded-xl bg-gray-100 text-gray-600 font-bold hover:bg-gray-200 transition-all text-sm"
                  >
                    Chỉnh sửa cấu hình
                  </button>
                  <button 
                    onClick={() => setIsEditing(!isEditing)}
                    className={cn(
                      "flex items-center gap-2 px-4 py-2 rounded-xl font-bold transition-all text-sm",
                      isEditing ? "bg-amber-100 text-amber-700 border border-amber-200" : "bg-blue-50 text-blue-600 hover:bg-blue-100"
                    )}
                  >
                    <Edit3 className="w-4 h-4" /> {isEditing ? "Xong (Lưu tạm)" : "Chỉnh sửa nội dung"}
                  </button>
                  <button 
                    onClick={() => setShowAnswerKey(!showAnswerKey)}
                    className={cn(
                      "flex items-center gap-2 px-4 py-2 rounded-xl font-bold transition-all text-sm",
                      showAnswerKey ? "bg-emerald-100 text-emerald-700 border border-emerald-200" : "bg-emerald-50 text-emerald-600 hover:bg-emerald-100"
                    )}
                  >
                    <CheckCircle2 className="w-4 h-4" /> {showAnswerKey ? "Xem Đề bài" : "Xem Đáp án"}
                  </button>
                  {showAnswerKey && (
                    <button 
                      onClick={downloadAnswerKey}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-50 text-amber-700 font-bold hover:bg-amber-100 transition-all text-sm border border-amber-200"
                    >
                      <Upload className="w-4 h-4 rotate-180" /> Tải Đáp án (.txt)
                    </button>
                  )}
                </div>
                <div className="flex gap-3">
                  <button 
                    onClick={saveToGoogleSheets}
                    className="flex items-center gap-2 px-6 py-2 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 shadow-md transition-all text-sm"
                  >
                    <FileSpreadsheet className="w-4 h-4" /> Lưu Google Sheets
                  </button>
                  <button 
                    onClick={() => window.print()}
                    className="flex items-center gap-2 px-6 py-2 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-700 shadow-md transition-all text-sm"
                  >
                    <Printer className="w-4 h-4" /> Xuất PDF / In đề
                  </button>
                </div>
              </div>

              <div className="bg-white shadow-2xl rounded-sm p-12 min-h-[1000px] border border-gray-200 print:shadow-none print:border-none font-serif text-black" id="exam-paper">
                {showAnswerKey ? (
                  <div className="space-y-8">
                    <div className="text-center mb-8 space-y-2">
                      <h2 className="text-xl font-bold uppercase">HƯỚNG DẪN CHẤM VÀ ĐÁP ÁN</h2>
                      <p className="font-bold uppercase">MÔN: TIN HỌC - LỚP {grade}</p>
                      <p className="font-bold uppercase">{period.toUpperCase()}</p>
                    </div>

                    <table className="w-full border-collapse border border-black">
                      <thead>
                        <tr className="bg-gray-100">
                          <th className="border border-black p-2 w-20">Câu</th>
                          <th className="border border-black p-2">Đáp án / Hướng dẫn chấm</th>
                          <th className="border border-black p-2 w-24">Điểm</th>
                        </tr>
                      </thead>
                      <tbody>
                        {examData.sections.flatMap((s, sIdx) => s.questions.map((q, qIdx) => ({ ...q, sIdx, qIdx }))).map((q, idx) => (
                          <tr key={idx}>
                            <td className="border border-black p-2 text-center font-bold">{q.id}</td>
                            <td className="border border-black p-2">
                              <div 
                                className={cn(isEditing && "bg-amber-50 outline-dashed outline-1 outline-amber-300 p-1")}
                                contentEditable={isEditing}
                                suppressContentEditableWarning={true}
                                onBlur={(e) => updateExamData(q.sIdx, q.qIdx, 'answer', e.currentTarget.textContent)}
                              >
                                {q.type === 'mc' && q.subQuestions ? (
                                  <div className="space-y-1">
                                    {q.subQuestions.map((sub, sIdx) => (
                                      <p key={sIdx}>{sub.label}. {sub.answer}</p>
                                    ))}
                                  </div>
                                ) : (
                                  <p>{q.answer || (q.type === 'essay' || q.type === 'practice' ? "Hướng dẫn chấm chi tiết..." : "Xem nội dung đề bài")}</p>
                                )}
                              </div>
                            </td>
                            <td className="border border-black p-2 text-center">
                              <span
                                className={cn(isEditing && "bg-amber-50 outline-dashed outline-1 outline-amber-300 p-1")}
                                contentEditable={isEditing}
                                suppressContentEditableWarning={true}
                                onBlur={(e) => updateExamData(q.sIdx, q.qIdx, 'points', Number(e.currentTarget.textContent))}
                              >
                                {q.points}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    
                    <div className="mt-8 italic text-sm">
                      * Lưu ý: Đối với các câu hỏi tự luận hoặc thực hành, giáo viên linh hoạt chấm điểm dựa trên mức độ hoàn thành của học sinh.
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Header Section */}
                <div className="grid grid-cols-2 mb-8">
                  <div className="text-center space-y-1">
                    <p className="uppercase text-sm">ỦY BAN NHÂN DÂN XÃ ....................</p>
                    <p className="uppercase font-bold text-sm">TRƯỜNG: ...........................................</p>
                    <div className="w-32 h-[1px] bg-black mx-auto mt-2" />
                  </div>
                  <div className="text-center space-y-1 flex flex-col justify-center">
                    {/* Motto removed as requested */}
                  </div>
                </div>

                <div className="text-center mb-8 space-y-2">
                  <h2 
                    className={cn("text-xl font-bold uppercase", isEditing && "bg-amber-50 outline-dashed outline-1 outline-amber-300 p-1")}
                    contentEditable={isEditing}
                    suppressContentEditableWarning={true}
                  >
                    ĐỀ KIỂM TRA ĐỊNH KỲ {period.toUpperCase()}
                  </h2>
                  <p 
                    className={cn("font-bold uppercase", isEditing && "bg-amber-50 outline-dashed outline-1 outline-amber-300 p-1")}
                    contentEditable={isEditing}
                    suppressContentEditableWarning={true}
                  >
                    MÔN: TIN HỌC - LỚP {grade}
                  </p>
                  <p 
                    className={cn("font-bold", isEditing && "bg-amber-50 outline-dashed outline-1 outline-amber-300 p-1")}
                    contentEditable={isEditing}
                    suppressContentEditableWarning={true}
                  >
                    NĂM HỌC: 2025 - 2026
                  </p>
                  <p 
                    className={cn("italic", isEditing && "bg-amber-50 outline-dashed outline-1 outline-amber-300 p-1")}
                    contentEditable={isEditing}
                    suppressContentEditableWarning={true}
                  >
                    Thời gian làm bài: 35 phút (không kể thời gian giao đề)
                  </p>
                </div>

                <div className="mb-8 space-y-4">
                  <div className="flex justify-between">
                    <p className="font-bold">Họ và tên học sinh: .........................................................................</p>
                    <p className="font-bold">Lớp: ...................</p>
                  </div>
                </div>

                {/* Questions Section */}
                <div className="space-y-8">
                  {examData.sections.map((section, sIdx) => (
                    <React.Fragment key={sIdx}>
                      <h3 
                        className={cn("font-bold text-lg uppercase mt-6 mb-4", isEditing && "bg-amber-50 outline-dashed outline-1 outline-amber-300 p-1")}
                        contentEditable={isEditing}
                        suppressContentEditableWarning={true}
                        onBlur={(e) => {
                          const newData = JSON.parse(JSON.stringify(examData));
                          newData.sections[sIdx].title = e.currentTarget.textContent;
                          setExamData(newData);
                        }}
                      >
                        {section.title}
                      </h3>
                          {section.questions.map((q, qIdx) => (
                            <div key={qIdx} className="space-y-4">
                              <div className="space-y-2">
                                <p className="text-justify leading-relaxed">
                                  <span className="font-bold">Câu {q.id}</span> <span className="italic">({q.points} điểm)</span>: 
                                  <span 
                                    className={cn(isEditing && "bg-amber-50 outline-dashed outline-1 outline-amber-300 p-1 ml-1")}
                                    contentEditable={isEditing}
                                    suppressContentEditableWarning={true}
                                    onBlur={(e) => updateExamData(sIdx, qIdx, 'content', e.currentTarget.textContent)}
                                  >
                                    {q.type === 'fill' ? "Em hãy chọn từ thích hợp để điền vào chỗ trống:" : q.content}
                                  </span>
                                </p>
                                
                                {/* Sub-questions for MC type */}
                                {q.type === 'mc' && q.subQuestions && (
                                  <div className="space-y-4 pl-4">
                                    {q.subQuestions.map((sub, subIdx) => (
                                      <div key={subIdx} className="space-y-2">
                                        <p className="text-justify leading-relaxed">
                                          {sub.label}. 
                                          <span 
                                            className={cn(isEditing && "bg-amber-50 outline-dashed outline-1 outline-amber-300 p-1 ml-1")}
                                            contentEditable={isEditing}
                                            suppressContentEditableWarning={true}
                                            onBlur={(e) => updateExamData(sIdx, qIdx, 'subContent', e.currentTarget.textContent, subIdx)}
                                          >
                                            {sub.content}
                                          </span>
                                        </p>
                                        {sub.options && (
                                          <div className="grid grid-cols-1 gap-1 exam-option">
                                            {sub.options.map((opt, optIdx) => (
                                              <p 
                                                key={optIdx}
                                                className={cn(isEditing && "bg-amber-50 outline-dashed outline-1 outline-amber-300 p-1")}
                                                contentEditable={isEditing}
                                                suppressContentEditableWarning={true}
                                                onBlur={(e) => updateExamData(sIdx, qIdx, 'subOption', e.currentTarget.textContent, subIdx, optIdx)}
                                              >
                                                {opt}
                                              </p>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                )}
    
                                {/* Standard options for other types if no sub-questions */}
                                {q.type !== 'mc' && q.options && (
                                  <div className="mt-2">
                                    {q.type === 'match' ? (
                                      <div className="grid grid-cols-2 gap-8 pl-4">
                                        <div className="space-y-2">
                                          <p className="font-bold underline mb-2">Cột A</p>
                                          {q.options.filter(opt => /^\d+\./.test(opt)).map((opt, optIdx) => (
                                            <p 
                                              key={optIdx}
                                              className={cn(isEditing && "bg-amber-50 outline-dashed outline-1 outline-amber-300 p-1")}
                                              contentEditable={isEditing}
                                              suppressContentEditableWarning={true}
                                              onBlur={(e) => updateExamData(sIdx, qIdx, 'option', e.currentTarget.textContent, undefined, q.options!.indexOf(opt))}
                                            >
                                              {opt}
                                            </p>
                                          ))}
                                        </div>
                                        <div className="space-y-2">
                                          <p className="font-bold underline mb-2">Cột B</p>
                                          {q.options.filter(opt => /^[a-z]\./.test(opt)).map((opt, optIdx) => (
                                            <p 
                                              key={optIdx}
                                              className={cn(isEditing && "bg-amber-50 outline-dashed outline-1 outline-amber-300 p-1")}
                                              contentEditable={isEditing}
                                              suppressContentEditableWarning={true}
                                              onBlur={(e) => updateExamData(sIdx, qIdx, 'option', e.currentTarget.textContent, undefined, q.options!.indexOf(opt))}
                                            >
                                              {opt}
                                            </p>
                                          ))}
                                        </div>
                                      </div>
                                    ) : q.type === 'fill' ? (
                                      <div className="pl-4 space-y-4">
                                        <div className="border border-dashed border-gray-400 p-2 rounded-md inline-block italic">
                                          Từ gợi ý: 
                                          <span 
                                            className={cn(isEditing && "bg-amber-50 outline-dashed outline-1 outline-amber-300 p-1 ml-1")}
                                            contentEditable={isEditing}
                                            suppressContentEditableWarning={true}
                                            onBlur={(e) => updateExamData(sIdx, qIdx, 'options', e.currentTarget.textContent?.split(',').map(s => s.trim()))}
                                          >
                                            {q.options.join(', ')}
                                          </span>
                                        </div>
                                        <p 
                                          className={cn("leading-loose text-justify", isEditing && "bg-amber-50 outline-dashed outline-1 outline-amber-300 p-1")}
                                          contentEditable={isEditing}
                                          suppressContentEditableWarning={true}
                                          onBlur={(e) => updateExamData(sIdx, qIdx, 'content', e.currentTarget.textContent)}
                                        >
                                          {q.content}
                                        </p>
                                      </div>
                                    ) : (
                                      <div className="grid grid-cols-1 gap-2 exam-option pl-8">
                                        {q.options.map((opt, optIdx) => (
                                          <p 
                                            key={optIdx}
                                            className={cn(isEditing && "bg-amber-50 outline-dashed outline-1 outline-amber-300 p-1")}
                                            contentEditable={isEditing}
                                            suppressContentEditableWarning={true}
                                            onBlur={(e) => updateExamData(sIdx, qIdx, 'option', e.currentTarget.textContent, undefined, optIdx)}
                                          >
                                            {opt}
                                          </p>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}
    
                                {(q.type === 'essay' || q.type === 'practice') && (
                                  <div className={cn("mt-4 h-32 border border-gray-200 rounded-sm", isEditing && "bg-amber-50")} />
                                )}
                              </div>
                            </div>
                          ))}
                        </React.Fragment>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <Footer />
    </div>
  );
}

// --- Sub-components ---

const DashboardButton = ({ icon, title, desc, color, onClick }: { icon: React.ReactNode, title: string, desc: string, color: string, onClick: () => void }) => (
  <button 
    onClick={onClick}
    className="bg-white rounded-3xl p-8 shadow-xl hover:shadow-2xl transition-all group border border-gray-100 flex flex-col items-center text-center space-y-4 hover:-translate-y-2"
  >
    <div className={cn("w-20 h-20 rounded-2xl flex items-center justify-center text-white shadow-lg transition-transform group-hover:scale-110", color)}>
      {icon}
    </div>
    <div>
      <h3 className="text-xl font-bold text-gray-800">{title}</h3>
      <p className="text-gray-500 text-sm">{desc}</p>
    </div>
  </button>
);

const MatrixInput = ({ label, value, onChange, disabled }: { label: string, value: number, onChange: (v: number) => void, disabled?: boolean }) => (
  <div className="space-y-1">
    <label className="text-[10px] font-bold text-blue-400 uppercase">{label}</label>
    <input 
      type="number" 
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      disabled={disabled}
      className="w-full p-2 rounded-lg border border-blue-100 outline-none focus:ring-2 focus:ring-blue-400 disabled:bg-gray-100 disabled:text-gray-400"
    />
  </div>
);
