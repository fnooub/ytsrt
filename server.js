//=============================================================================
// 1. KHỞI TẠO VÀ CẤU HÌNH
//=============================================================================

// Tải các biến môi trường (API keys) từ file .env
require('dotenv').config();

const express = require('express');
const cors = require('cors'); // Cho phép tiện ích Chrome gọi API
const app = express();

// Middleware: Cho phép server đọc JSON gửi lên và cho phép CORS
app.use(cors()); 
app.use(express.json());

//=============================================================================
// 2. IMPORT TẤT CẢ LOGIC TỪ CÁC FILE KHÁC
//=============================================================================

const {
    optimizeKeywordForPexels,
    translateToEnglish,
    getNewKeywordSuggestion
} = require('./logic/aiLogic');

const {
    findBestMatchingVideo,
    findBestMatchingPhoto,
    findBestMatchingVecteezyVideo
} = require('./logic/matchingLogic');

const {
    fetchPexelsVideos,
    fetchPexelsPhotos,
    fetchPixabayVideos,
    PEXELS_API_KEYS // Import biến này để kiểm tra lúc khởi động
} = require('./logic/pexelsLogic');

const {
    fetchVecteezyVideos,
    fetchVecteezyVectors,
    fetchVecteezyPhotos
} = require('./logic/scrapingLogic');

//=============================================================================
// 3. ĐỊNH NGHĨA CÁC API ENDPOINTS
//=============================================================================

/**
 * HÀM HELPER: Lấy key của người dùng từ header.
 * @param {import('express').Request} req - Đối tượng Request
 * @returns {string | null} - Key của người dùng (chỉ phần sk-...) hoặc null.
 */
function getUserKeyFromHeader(req) {
    const authHeader = req.headers['authorization']; // "Bearer sk-or-v1-..."
    if (authHeader && authHeader.startsWith('Bearer ')) {
        return authHeader.split(' ')[1]; // Trả về "sk-or-v1-..."
    }
    return null;
}

/**
 * API CHÍNH: Tìm tất cả media cho một cảnh
 * Tiện ích Chrome sẽ gọi API này cho mỗi cảnh SRT.
 */
app.post('/api/find-media-for-scene', async (req, res) => {
    try {
        // [SỬA ĐỔI] Lấy key của người dùng từ header
        const userKey = getUserKeyFromHeader(req);

        const { srtKeywordEn, srtId } = req.body;
        if (!srtKeywordEn) {
            return res.status(400).json({ error: 'Thiếu srtKeywordEn' });
        }

        // 1. Logic AI (truyền userKey vào)
        const optimizedKeyword = await optimizeKeywordForPexels(srtKeywordEn, srtId, userKey);

        // 2. Gọi tất cả các nguồn media song song
        // (Lưu ý: các hàm này dùng key của BẠN, không phải userKey)
        const [
            pexelsVideoData,
            pexelsPhotoData,
            pixabayVideoData,
            vecteezyVideoData,
            vecteezyVectorData,
            vecteezyPhotoData
        ] = await Promise.all([
            fetchPexelsVideos(optimizedKeyword),
            fetchPexelsPhotos(optimizedKeyword),
            fetchPixabayVideos(optimizedKeyword),
            fetchVecteezyVideos(optimizedKeyword),
            fetchVecteezyVectors(optimizedKeyword),
            fetchVecteezyPhotos(optimizedKeyword)
        ]);

        // 3. Logic Thuật toán (chạy trên server)
        const { video: bestPexelsVid } = findBestMatchingVideo(optimizedKeyword, pexelsVideoData.videos);
        const { photo: bestPexelsPhoto } = findBestMatchingPhoto(optimizedKeyword, pexelsPhotoData.photos);
        const { video: bestVecteezyVid, level: vecteezyLevel } = findBestMatchingVecteezyVideo(optimizedKeyword, vecteezyVideoData);

        // 4. Trả về một JSON duy nhất đã được xử lý
        res.json({
            optimizedKeyword: optimizedKeyword,
            
            pexels_videos: {
                all: pexelsVideoData.videos,
                total_results: pexelsVideoData.total_results,
                bestVideoId: bestPexelsVid ? String(bestPexelsVid.id) : null
            },
            pexels_photos: {
                all: pexelsPhotoData.photos,
                total_results: pexelsPhotoData.total_results,
                bestPhotoId: bestPexelsPhoto ? bestPexelsPhoto.id : null
            },
            pixabay_videos: {
                all: pixabayVideoData.hits,
                total_results: pixabayVideoData.totalHits,
                bestVideoId: null 
            },
            vecteezy_videos: {
                all: vecteezyVideoData,
                total_results: vecteezyVideoData.length,
                bestVideoId: bestVecteezyVid ? bestVecteezyVid.pageUrl : null,
                level: vecteezyLevel
            },
            vecteezy_vectors: {
                all: vecteezyVectorData,
                total_results: vecteezyVectorData.length
            },
            vecteezy_photos: {
                all: vecteezyPhotoData,
                total_results: vecteezyPhotoData.length
            }
        });

    } catch (error) {
        console.error('Lỗi nghiêm trọng tại /api/find-media-for-scene:', error);
        res.status(500).json({ error: 'Lỗi máy chủ nội bộ' });
    }
});

/**
 * API PHỤ: Dịch văn bản (cho ô tìm kiếm thủ công)
 */
app.post('/api/translate', async (req, res) => {
    try {
        // [SỬA ĐỔI] Lấy key của người dùng từ header
        const userKey = getUserKeyFromHeader(req);

        const { text } = req.body;
        if (!text) {
            return res.status(400).json({ error: 'Thiếu "text"' });
        }
        
        // Truyền userKey vào
        const translatedText = await translateToEnglish(text, userKey);
        res.json({ translatedText: translatedText });
    } catch (error) {
        res.status(500).json({ error: 'Lỗi dịch thuật' });
    }
});

/**
 * API PHỤ: Gợi ý từ khóa mới (cho nút "Tối ưu từ khóa")
 */
app.post('/api/suggest-keyword', async (req, res) => {
     try {
        // [SỬA ĐỔI] Lấy key của người dùng từ header
        const userKey = getUserKeyFromHeader(req);

        const { vietnameseText, history } = req.body;
        if (!vietnameseText) {
            return res.status(400).json({ error: 'Thiếu "vietnameseText"' });
        }
        
        // Truyền userKey vào
        const newKeyword = await getNewKeywordSuggestion(vietnameseText, history || [], userKey);
        res.json({ newKeyword: newKeyword });
    } catch (error) {
        res.status(500).json({ error: 'Lỗi tạo gợi ý' });
    }
});


/**
 * API KIỂM TRA: Dùng để kiểm tra xem server có đang chạy không.
 */
app.get('/', (req, res) => {
    res.send('Chào mừng đến với Backend Tiện ích! Server đang hoạt động.');
});

/**
 * API KIỂM TRA: Dùng để kiểm tra file .env
 */
app.get('/api/test-key', (req, res) => {
    const pexels = process.env.PEXELS_KEY_1 ? 'OK' : 'MISSING';
    const pixabay = process.env.PIXABAY_KEY ? 'OK' : 'MISSING';
    const openrouter = process.env.OPENROUTER_KEY_1 ? 'OK' : 'MISSING';
    res.json({
        message: 'Kiểm tra biến môi trường:',
        Pexels: pexels,
        Pixabay: pixabay,
        OpenRouter_Default: openrouter // Key mặc định của bạn
    });
});

//=============================================================================
// 4. KHỞI ĐỘNG SERVER
//=============================================================================

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`✅ Server đang chạy tại http://localhost:${PORT}`);
    
    // [ĐÃ SỬA] Dùng biến PEXELS_API_KEYS đã import
    if(PEXELS_API_KEYS && PEXELS_API_KEYS.length > 0) {
        console.log(`🔑 Đã tải thành công ${PEXELS_API_KEYS.length} Pexels API keys.`);
    } else {
        console.warn(`⚠️ CẢNH BÁO: Không tìm thấy Pexels API keys trong .env.`);
    }
});