import { GoogleGenAI, Type } from "@google/genai";

export const generateExamPrompt = (config: any, context: string) => {
  const { grade, period, structure, matrix, bookSet } = config;
  
  let structurePrompt = "";
  if (structure === "1") {
    structurePrompt = `
      Cấu trúc 1 (Mặc định):
      - Bộ sách: ${bookSet}
      - 40% Nhận biết, 40% Thông hiểu, 20% Vận dụng.
      - Lớp ${grade}: Tổng 10 điểm.
      - Phân bổ: ${grade === '3' ? '60% TN (6đ), 40% TL (4đ)' : grade === '4' ? '60% TN (6đ), 40% TL (4đ)' : '50% TN (5đ), 50% TL (5đ)'}.
      - Thứ tự: Các câu hỏi được đánh số liên tục từ 1 đến hết.
    `;
  } else {
    structurePrompt = `
      Cấu trúc 2 (Ma trận tùy chỉnh):
      - Bộ sách: ${bookSet}
      - Tỉ lệ TN/VD: ${matrix.tnRatio}/${matrix.vdRatio}
      - YÊU CẦU BẮT BUỘC về số lượng câu hỏi:
        + Trắc nghiệm Nhiều lựa chọn (mc): ${matrix.mcCount} câu.
        + Trắc nghiệm Đúng/Sai (tf): ${matrix.tfCount} câu.
        + Trắc nghiệm Nối cột (match): ${matrix.matchCount} câu.
        + Trắc nghiệm Điền khuyết (fill): ${matrix.fillCount} câu.
        + Tự luận Nhận biết (essay): ${matrix.essayNB} câu.
        + Tự luận Thông hiểu (essay): ${matrix.essayTH} câu.
        + Tự luận Vận dụng (essay): ${matrix.essayVD} câu.
        + Thực hành (practice): ${matrix.practiceCount} câu.
      - Đánh số câu hỏi liên tục từ 1 đến hết.
      - TỔNG ĐIỂM PHẢI LÀ 10. Hãy điều chỉnh điểm từng câu sao cho hợp lý nhất.
    `;
  }

  return `
    Bạn là một chuyên gia soạn đề thi Tin học Tiểu học theo bộ sách ${bookSet}. Hãy tạo một đề thi cho Lớp ${grade}, thời điểm ${period}.
    
    NGUỒN NỘI DUNG QUAN TRỌNG:
    - Nếu có dữ liệu ngữ cảnh sau đây, hãy ƯU TIÊN sử dụng nó để đặt câu hỏi: ${context || "Sử dụng kiến thức chuẩn trong bộ sách " + bookSet}
    
    Yêu cầu kỹ thuật:
    ${structurePrompt}
    
    QUY TẮC NGHIÊM NGẶT:
    1. Số lượng câu hỏi của mỗi loại PHẢI CHÍNH XÁC như yêu cầu trong Ma trận tùy chỉnh (nếu dùng Cấu trúc 2).
    2. Tổng điểm của tất cả các câu cộng lại PHẢI BẰNG 10.0 ĐIỂM.
    3. Tiêu đề: UBND Xã..., Trường..., ĐỀ KIỂM TRA..., MÔN TIN HỌC - LỚP ${grade}, NĂM HỌC 2025-2026, Thời gian: 35 phút.
    2. Câu hỏi: "Câu X (Y điểm): [Nội dung câu hỏi]". Chữ "Câu X" viết ĐẬM, "(Y điểm)" viết in nghiêng ngay sau "Câu X", không có dấu hai chấm ngăn cách giữa "Câu X" và "(Y điểm)". Dấu hai chấm nằm sau "(Y điểm)".
    3. Nội dung câu hỏi: chữ in thường, đứng sau mức điểm. 
    4. QUAN TRỌNG: Trong trường JSON, trường "content" CHỈ CHỨA nội dung câu hỏi, KHÔNG bao gồm tiền tố "Câu X (Y điểm):".
    5. Cấu trúc câu hỏi Trắc nghiệm nhiều lựa chọn (mc): Mỗi câu PHẢI có 2 ý nhỏ (ý a và ý b). 
       - Lớp 3: Mỗi ý có 3 phương án (A, B, C).
       - Lớp 4-5: Mỗi ý có 4 phương án (A, B, C, D).
    6. Phương án A, B, C, D lùi vào 1 tab (1cm).
    7. KHÔNG tạo trắc nghiệm ở mức Vận dụng.
    8. Đánh số câu hỏi liên tục từ 1 đến hết đề thi (Câu 1, Câu 2, Câu 3...). KHÔNG ghi các tiêu đề phần như "I. TRẮC NGHIỆM", "II. TỰ LUẬN", "NHẬN BIẾT", "THÔNG HIỂU", "VẬN DỤNG".
    9. Đối với câu hỏi Nối cột (match): Trường "content" chứa lời dẫn (ví dụ: "Em hãy nối các nhóm lệnh..."). Trường "options" phải chứa danh sách các mục của cả 2 cột. Các mục cột A bắt đầu bằng "1.", "2.", "3."... Các mục cột B bắt đầu bằng "a.", "b.", "c."...
    10. Đối với câu hỏi Điền khuyết (fill): Trường "content" CHỈ CHỨA đoạn văn có các chỗ trống ký hiệu là (1), (2), (3)... KHÔNG bao gồm lời dẫn. Trường "options" chứa danh sách các từ gợi ý để điền vào.
    
    Phân bổ điểm:
    - Trắc nghiệm nhiều lựa chọn: 0.25đ cho mỗi ý đúng (tổng 0.5đ/câu).
    - Trắc nghiệm đúng sai: 1đ cho 4 ý.
    - Trắc nghiệm nối cột: 1đ cho 4 ý.
    - Trắc nghiệm điền khuyết: 1đ cho 4 vị trí.
    - Tự luận: NB (1đ), TH (1đ), VD (1đ).
    - Thực hành: Lớp 3 (1đ), Lớp 4 (2đ), Lớp 5 (2-3đ).
    
    Hãy trả về dữ liệu dưới dạng JSON có cấu trúc:
    {
      "header": { ... },
      "sections": [
        {
          "title": "...",
          "questions": [
            { 
              "id": 1, 
              "points": 0.5, 
              "type": "mc", 
              "content": "Nội dung dẫn chung (nếu có)", 
              "subQuestions": [
                { "label": "a", "content": "Câu hỏi ý a", "options": ["A. ", "B. ", "C. "], "answer": "A" },
                { "label": "b", "content": "Câu hỏi ý b", "options": ["A. ", "B. ", "C. "], "answer": "B" }
              ]
            },
            { "id": 2, "points": 1, "type": "tf", "content": "...", "options": ["Ý 1", "Ý 2", "Ý 3", "Ý 4"], "answer": "Đ, S, Đ, S" }
          ]
        }
      ]
    }
  `;
};

export const examSchema = {
  type: Type.OBJECT,
  properties: {
    header: {
      type: Type.OBJECT,
      properties: {
        ubnd: { type: Type.STRING },
        school: { type: Type.STRING },
        title: { type: Type.STRING },
        subject: { type: Type.STRING },
        year: { type: Type.STRING },
        time: { type: Type.STRING }
      },
      required: ["ubnd", "school", "title", "subject", "year", "time"]
    },
    sections: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.INTEGER },
                points: { type: Type.NUMBER },
                type: { type: Type.STRING, enum: ["mc", "tf", "match", "fill", "essay", "practice"] },
                content: { type: Type.STRING },
                subQuestions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      label: { type: Type.STRING },
                      content: { type: Type.STRING },
                      options: { type: Type.ARRAY, items: { type: Type.STRING } },
                      answer: { type: Type.STRING }
                    },
                    required: ["label", "content"]
                  }
                },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                answer: { type: Type.STRING }
              },
              required: ["id", "points", "type", "content"]
            }
          }
        },
        required: ["title", "questions"]
      }
    }
  },
  required: ["header", "sections"]
};
