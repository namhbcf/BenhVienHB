export type VideoCategory = 'all' | 'overview' | 'guide' | 'departments' | 'techniques';

export interface HospitalYouTubeVideo {
  id: string;
  title: string;
  shortTitle: string;
  category: Exclude<VideoCategory, 'all'>;
  duration: string;
  published: string;
  views?: string;
  channel: string;
  summary: string;
  /** Optional 3D building ID in HOSPITAL_BLOCKS linked to this video */
  blockId?: string;
  /** Optional 3D camera preset for seamless fly-to from the video */
  cameraPreset?: string;
  featured?: boolean;
}

export interface HistoryMilestone {
  year: string;
  title: string;
  detail: string;
}

export interface CheckupStep {
  step: number;
  title: string;
  detail: string;
  blockId: string;
  blockLabel: string;
}

export interface GuidedTourStop {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  cameraPreset?: string;
  blockId?: string;
  videoId: string;
  highlightFact: string;
}

export const OFFICIAL_YOUTUBE_CHANNEL = {
  name: 'Bệnh viện Đa khoa Hòa Bình',
  handle: '@BenhVienDaKhoaTinhHB',
  channelId: 'UCF1nPOpxzP7z2BNpwSMkXYQ',
  url: 'https://www.youtube.com/@BenhVienDaKhoaTinhHB',
  videosUrl: 'https://www.youtube.com/@BenhVienDaKhoaTinhHB/videos',
};

export const VIDEO_CATEGORY_LABELS: Record<VideoCategory, string> = {
  all: 'Tất cả video',
  overview: 'Giới thiệu & Lịch sử',
  guide: 'Quy trình & Dịch vụ',
  departments: 'Khoa & Khối nhà 3D',
  techniques: 'Kỹ thuật cao 2026',
};

/**
 * 100% verified official YouTube videos directly from @BenhVienDaKhoaTinhHB (UCF1nPOpxzP7z2BNpwSMkXYQ),
 * mapped directly to the hospital's 3D campus buildings and camera views.
 */
export const HOSPITAL_YOUTUBE_VIDEOS: HospitalYouTubeVideo[] = [
  {
    id: 'z3uoTwtuowU',
    title: 'Giới thiệu Bệnh viện Đa khoa tỉnh Hòa Bình (Bản đầy đủ · ENG SUB)',
    shortTitle: 'Giới thiệu tổng quan Bệnh viện (ENG SUB)',
    category: 'overview',
    duration: '5:28',
    published: 'Kênh chính thức',
    views: '1.878 lượt xem',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Toàn cảnh khuôn viên 3,9 ha bên bờ Sông Đà, hệ thống 33 khối nhà, 45 khoa phòng, trang thiết bị hiện đại và đội ngũ y bác sĩ bệnh viện Hạng I.',
    blockId: 'B3',
    cameraPreset: 'overview',
    featured: true,
  },
  {
    id: '9M5R5De0geg',
    title: 'Bệnh viện Đa khoa tỉnh Hòa Bình · 77 năm xây dựng và phát triển (1948–2025)',
    shortTitle: 'Phim tài liệu 77 năm xây dựng & phát triển',
    category: 'overview',
    duration: '19:13',
    published: 'Phóng sự lịch sử',
    views: '1.507 lượt xem',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Hành trình từ Nhà thương Hòa Bình năm 1948 đến trung tâm y tế Hạng I hiện đại của khu vực với gần 1.000 giường bệnh và hàng nghìn kỹ thuật tuyến trung ương.',
    blockId: 'A1',
    cameraPreset: 'overview',
    featured: true,
  },
  {
    id: 'r4JCpRcU8O8',
    title: 'Phóng sự toàn cảnh Bệnh viện Đa khoa tỉnh Hòa Bình',
    shortTitle: 'Phóng sự toàn cảnh cơ sở vật chất',
    category: 'overview',
    duration: '12:43',
    published: 'Phóng sự chính thức',
    views: '777 lượt xem',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Ghi hình thực tế hạ tầng các khối điều trị nội trú 5 tầng, khu kỹ thuật cao B3, hệ thống cầu nối trên cao và hoạt động khám chữa bệnh hằng ngày.',
    blockId: 'B8',
    cameraPreset: 'cluster_b3_b8_b6',
  },
  {
    id: 'NAbEq5kYMVw',
    title: 'Giới thiệu Bệnh viện Đa khoa tỉnh Hòa Bình (Bản tiêu chuẩn)',
    shortTitle: 'Giới thiệu cơ sở hạ tầng & chuyên khoa',
    category: 'overview',
    duration: '4:20',
    published: 'Kênh chính thức',
    views: '1.611 lượt xem',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Tổng hợp các chuyên khoa mũi nhọn, không gian khuôn viên xanh – sạch – đẹp và định hướng phát triển bệnh viện thông minh.',
    blockId: 'B3',
    cameraPreset: 'gate1',
  },
  {
    id: '9M6jWk7JkDE',
    title: 'BVĐK Hòa Bình đẩy mạnh cải cách hành chính, nâng cao chất lượng phục vụ người bệnh',
    shortTitle: 'Cải cách hành chính & chuyển đổi số 2026',
    category: 'overview',
    duration: '3:45',
    published: '10/2026',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Cập nhật mới nhất năm 2026 về đơn giản hóa thủ tục, thanh toán QR không tiền mặt, đăng ký khám bằng CCCD/VNeID và nâng cao sự hài lòng người bệnh.',
    blockId: 'A2',
    cameraPreset: 'gate1',
  },
  {
    id: '-7FT6WlSqR4',
    title: 'Bệnh viện Đa khoa tỉnh Hòa Bình xây dựng bệnh viện đa khoa hoàn chỉnh',
    shortTitle: 'Xây dựng bệnh viện đa khoa hoàn chỉnh',
    category: 'overview',
    duration: '8:05',
    published: 'Phóng sự chuyên đề',
    views: '654 lượt xem',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Đầu tư đồng bộ các trung tâm tim mạch, ung bướu, đột quỵ, hồi sức tích cực và đào tạo nhân lực chất lượng cao.',
    blockId: 'B7',
    cameraPreset: 'overview',
  },
  {
    id: 'maL7QKC7-68',
    title: 'Hướng dẫn khám bệnh tại Bệnh viện Đa khoa Hòa Bình',
    shortTitle: 'Hướng dẫn đi khám chi tiết (Mới nhất)',
    category: 'guide',
    duration: '2:51',
    published: '2026',
    views: '274 lượt xem',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Hướng dẫn từng bước từ Cổng số 1 vào Khoa Khám bệnh (Nhà A2), lấy số tự động, làm cận lâm sàng tại Nhà B3 và nhận thuốc tại Nhà thuốc bệnh viện.',
    blockId: 'A2',
    cameraPreset: 'gate1',
    featured: true,
  },
  {
    id: 'PuIbcxuHM3s',
    title: 'Quy trình khám chữa bệnh tại Bệnh viện Đa khoa tỉnh Hòa Bình',
    shortTitle: 'Quy trình khám chữa bệnh chuẩn 4 bước',
    category: 'guide',
    duration: '2:39',
    published: 'Kênh chính thức',
    views: '1.626 lượt xem',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Tóm tắt trực quan quy trình tiếp đón BHYT/dịch vụ, chỉ định xét nghiệm, chẩn đoán hình ảnh và thủ tục nhập viện nội trú.',
    blockId: 'A2',
    cameraPreset: 'gate1',
  },
  {
    id: 'Th9cluDPYP0',
    title: 'Bệnh viện Đa khoa tỉnh Hòa Bình triển khai Khám theo yêu cầu',
    shortTitle: 'Dịch vụ Khám theo yêu cầu & chọn bác sĩ',
    category: 'guide',
    duration: '3:12',
    published: 'Kênh chính thức',
    views: '8.657 lượt xem',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Giới thiệu khu Khám dịch vụ & theo yêu cầu (Nhà A6 ngay mặt tiền Cổng số 1): thủ tục nhanh, chọn bác sĩ chuyên khoa và mời chuyên gia tuyến trung ương.',
    blockId: 'A6',
    cameraPreset: 'gate1',
  },
  {
    id: 'Ul6E3oMIFPA',
    title: 'App Đăng ký khám chữa bệnh · Bệnh viện Đa khoa Hòa Bình',
    shortTitle: 'Hướng dẫn App đặt lịch khám trực tuyến',
    category: 'guide',
    duration: '3:00',
    published: 'Chuyển đổi số',
    views: '1.613 lượt xem',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Đặt lịch khám trước qua điện thoại, rút ngắn thời gian chờ tại quầy tiếp đón và tra cứu kết quả trực tuyến.',
    blockId: 'A2',
    cameraPreset: 'gate1',
  },
  {
    id: 'zwzKo56gJnI',
    title: 'Bảng giá dịch vụ theo yêu cầu · Bệnh viện Đa khoa Hòa Bình',
    shortTitle: 'Công khai bảng giá dịch vụ theo yêu cầu',
    category: 'guide',
    duration: '12:40',
    published: 'Kênh chính thức',
    views: '296 lượt xem',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Thông tin minh bạch về gói khám tổng quát, tầm soát ung thư, phòng điều trị tự nguyện và các dịch vụ kỹ thuật cao.',
    blockId: 'A6',
    cameraPreset: 'gate1',
  },
  {
    id: '7l9eatwg6qI',
    title: 'Khoa Khám bệnh & Phòng Tài chính Kế toán · Video giới thiệu khoa phòng',
    shortTitle: 'Khoa Khám bệnh (Nhà A2)',
    category: 'departments',
    duration: '3:53',
    published: 'Giới thiệu khoa',
    views: '10.720 lượt xem',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Không gian tiếp đón, hệ thống phòng khám đa chuyên khoa và khu thanh toán viện phí tại tòa Nhà A2 ngay bên trái Cổng số 1.',
    blockId: 'A2',
    cameraPreset: 'gate1',
  },
  {
    id: 'u346db8zChQ',
    title: 'Khoa Hồi sức Tích cực 1 · Video quảng bá hình ảnh BVĐK Hòa Bình',
    shortTitle: 'Khoa Hồi sức Tích cực 1 (Nhà B3)',
    category: 'departments',
    duration: '4:57',
    published: 'Giới thiệu khoa',
    views: '9.395 lượt xem',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Nơi tiếp nhận và điều trị các ca bệnh nặng nguy kịch tại Tầng 3 Nhà B3 (Khoa Hồi sức tích cực 1 – ICU Nội – Chống độc) với hệ thống máy thở, lọc máu liên tục và theo dõi 24/7.',
    blockId: 'B3',
    cameraPreset: 'cluster_b3_b8_b6',
  },
  {
    id: 'jadjNIRmCTY',
    title: 'Khoa Hồi sức Tích cực 2 & Cấp cứu · Video giới thiệu khoa phòng',
    shortTitle: 'Khoa Hồi sức Cấp cứu (Nhà B4)',
    category: 'departments',
    duration: '4:53',
    published: 'Giới thiệu khoa',
    views: '607 lượt xem',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Cận cảnh tuyến đầu cấp cứu 24/7 tại Nhà B4 kết nối trực tiếp cầu nối trên cao sang trung tâm phẫu thuật & xét nghiệm Nhà B3.',
    blockId: 'B4',
    cameraPreset: 'gate1',
  },
  {
    id: '_hX_jsDaLLE',
    title: 'Khoa Chẩn đoán Hình ảnh · X-Quang, CT-Scanner & Cộng hưởng từ MRI',
    shortTitle: 'Khoa Chẩn đoán Hình ảnh (Nhà B3 & B16)',
    category: 'departments',
    duration: '4:16',
    published: 'Giới thiệu khoa',
    views: '324 lượt xem',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Hệ thống chụp cắt lớp vi tính đa dãy, siêu âm màu 4D tại Tầng 1 Nhà B3 và khu chụp cộng hưởng từ MRI tại Nhà B15/B16.',
    blockId: 'B3',
    cameraPreset: 'cluster_b3_b8_b6',
  },
  {
    id: 'G052ovTxe8U',
    title: 'Khoa Ngoại Tổng hợp · Khối Ngoại 5 tầng Nhà B8',
    shortTitle: 'Khoa Ngoại Tổng hợp (Nhà B8)',
    category: 'departments',
    duration: '2:59',
    published: 'Giới thiệu khoa',
    views: '555 lượt xem',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Giới thiệu đội ngũ phẫu thuật viên và buồng bệnh hiện đại tại Tầng 4 Nhà B8 — chuyên phẫu thuật nội soi ổ bụng, tiêu hóa và cấp cứu ngoại khoa.',
    blockId: 'B8',
    cameraPreset: 'cluster_b3_b8_b6',
  },
  {
    id: 'ZmUyCKTcuO4',
    title: 'Khoa Ngoại Tiết niệu & Nam học · Tầng 3 Nhà B8',
    shortTitle: 'Khoa Tiết niệu & Nam học (Nhà B8)',
    category: 'departments',
    duration: '2:35',
    published: 'Giới thiệu khoa',
    views: '388 lượt xem',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Triển khai thường quy tán sỏi qua da, nội soi ngược dòng bằng laser và chăm sóc sức khỏe nam giới tại Tầng 3 Nhà B8.',
    blockId: 'B8',
    cameraPreset: 'cluster_b3_b8_b6',
  },
  {
    id: 'N4ojPOFV_ew',
    title: 'Khoa Nội Tim mạch · Quản lý & can thiệp bệnh lý tim mạch (Nhà B7)',
    shortTitle: 'Khoa Nội Tim mạch (Nhà B7)',
    category: 'departments',
    duration: '3:21',
    published: 'Giới thiệu khoa',
    views: '840 lượt xem',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Chẩn đoán, can thiệp mạch vành và điều trị chuyên sâu bệnh lý tim mạch, tăng huyết áp tại Tầng 4 tòa Nhà B7 (Khoa Nội tim mạch – Đơn nguyên Can thiệp tim mạch DSA).',
    blockId: 'B7',
    cameraPreset: 'cluster_b3_b8_b6',
  },
  {
    id: 'iolQJTIGf0o',
    title: 'Khoa Ung bướu · Chăm sóc & điều trị toàn diện người bệnh ung thư (Nhà B5)',
    shortTitle: 'Khoa Ung bướu (Nhà B5)',
    category: 'departments',
    duration: '5:08',
    published: 'Giới thiệu khoa',
    views: '478 lượt xem',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Khối điều trị chuyên khoa Ung bướu tại Nhà B5 với đầy đủ phẫu thuật, hóa trị, điều trị đích và chăm sóc giảm nhẹ.',
    blockId: 'B5',
    cameraPreset: 'overview',
  },
  {
    id: '8h-6E1DAeb8',
    title: 'Khoa Nội tiết · Khối Nội khoa (Tầng 5 Nhà B7)',
    shortTitle: 'Khoa Nội tiết (Tầng 5 Nhà B7)',
    category: 'departments',
    duration: '2:49',
    published: 'Giới thiệu khoa',
    views: '1.573 lượt xem',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Quản lý bệnh lý đái tháo đường, tuyến giáp và rối loạn chuyển hóa tại Khoa Nội tiết, Tầng 5 Nhà B7 – khối Nội khoa trung tâm.',
    blockId: 'B7',
    cameraPreset: 'overview',
  },
  {
    id: 'k7IX96yUk_c',
    title: 'Khoa Vi sinh · Hệ thống xét nghiệm hiện đại Tầng 2 Nhà B3',
    shortTitle: 'Khoa Vi sinh & Xét nghiệm (Nhà B3)',
    category: 'departments',
    duration: '2:44',
    published: 'Giới thiệu khoa',
    views: '265 lượt xem',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Hệ thống xét nghiệm tự động hóa phục vụ chẩn đoán nhanh và kiểm soát kháng sinh toàn viện tại Tầng 2 Nhà B3.',
    blockId: 'B3',
    cameraPreset: 'cluster_b3_b8_b6',
  },
  {
    id: 'ALfqL7KbKOc',
    title: 'Phòng Hành chính Quản trị · Nhà B12 (Tầng 2)',
    shortTitle: 'Hành chính Quản trị (Tầng 2 Nhà B12)',
    category: 'departments',
    duration: '4:00',
    published: 'Giới thiệu phòng',
    views: '273 lượt xem',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Vận hành cơ sở vật chất, cảnh quan khuôn viên và hậu cần toàn diện tại Phòng Hành chính quản trị, Tầng 2 Nhà B12.',
    blockId: 'B12',
    cameraPreset: 'overview',
  },
  {
    id: 'Fc7cj0hyQeo',
    title: 'Phòng Quản lý Chất lượng · Nâng chuẩn an toàn người bệnh (Nhà A1)',
    shortTitle: 'Phòng Quản lý Chất lượng (Nhà A1)',
    category: 'departments',
    duration: '3:16',
    published: 'Giới thiệu phòng',
    views: '1.964 lượt xem',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Cải tiến liên tục chất lượng dịch vụ, khảo sát hài lòng và tiêu chuẩn an toàn bệnh viện tại Tầng 2 Nhà A1.',
    blockId: 'A1',
    cameraPreset: 'gate2',
  },
  {
    id: '8erijpgC9Vk',
    title: 'Tán sỏi thành công ca gù vẹo cột sống nặng tại Bệnh viện Đa khoa Hòa Bình',
    shortTitle: 'Kỹ thuật cao: Tán sỏi ca cột sống phức tạp',
    category: 'techniques',
    duration: '2:18',
    published: '11/2026',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Thành công nổi bật tháng 11/2026 của ê-kíp Ngoại Tiết niệu (Nhà B8) trong xử lý ca sỏi thận khó trên bệnh nhân dị dạng cột sống nặng.',
    blockId: 'B8',
    cameraPreset: 'cluster_b3_b8_b6',
  },
  {
    id: '9uxUAxDXfOA',
    title: 'Phẫu thuật nội soi mũi xoang hiện đại · Khoa Tai Mũi Họng (Nhà B6)',
    shortTitle: 'Phẫu thuật nội soi mũi xoang (Nhà B6)',
    category: 'techniques',
    duration: '2:10',
    published: '11/2026',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Ứng dụng hệ thống nội soi độ nét cao điều trị viêm xoang mạn tính, polyp mũi ít xâm lấn tại Tầng 4 Nhà B6.',
    blockId: 'B6',
    cameraPreset: 'cluster_b3_b8_b6',
  },
  {
    id: '4iV2eeGhj60',
    title: 'Kỹ thuật nội soi phế quản ống mềm · Khoa Nội hô hấp – Lao (Tầng 6 Nhà B9)',
    shortTitle: 'Nội soi phế quản ống mềm (Tầng 6 Nhà B9)',
    category: 'techniques',
    duration: '2:25',
    published: '11/2026',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Khoa Nội hô hấp – Lao tại Tầng 6 Nhà B9 triển khai thường quy kỹ thuật nội soi phế quản giúp phát hiện sớm tổn thương phổi và xử trí dị vật đường thở.',
    blockId: 'B9',
    cameraPreset: 'cluster_b3_b8_b6',
  },
  {
    id: 'wXYSOnXEEUE',
    title: 'Bệnh viện Đa khoa tỉnh Hòa Bình triển khai nhiều kỹ thuật lâm sàng chuyên sâu',
    shortTitle: 'Làm chủ kỹ thuật lâm sàng tuyến trung ương',
    category: 'techniques',
    duration: '12:35',
    published: 'Phóng sự y khoa',
    views: '1.575 lượt xem',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Phóng sự chuyên sâu về can thiệp tim mạch, phẫu thuật sọ não – cột sống, thay khớp và điều trị đột quỵ giúp người dân không phải chuyển tuyến.',
    blockId: 'B7',
    cameraPreset: 'overview',
  },
  {
    id: '3jZXSimNj20',
    title: 'Khám sức khỏe định kỳ, khám sàng lọc miễn phí cho nhân dân Phường Hòa Bình',
    shortTitle: 'Khám sàng lọc cộng đồng Phường Hòa Bình',
    category: 'techniques',
    duration: '3:05',
    published: '10/2026',
    channel: OFFICIAL_YOUTUBE_CHANNEL.name,
    summary:
      'Hoạt động y tế cộng đồng tháng 10/2026 tầm soát bệnh không lây nhiễm cho người dân trên địa bàn Phường Hòa Bình.',
    blockId: 'A2',
    cameraPreset: 'gate1',
  },
];

export const HOSPITAL_HISTORY_MILESTONES: HistoryMilestone[] = [
  {
    year: '1948',
    title: 'Thành lập tiền thân Nhà thương Hòa Bình',
    detail:
      'Ra đời trong kháng chiến chống Pháp, đặt nền móng chăm sóc sức khỏe cho bộ đội và nhân dân các dân tộc tỉnh Hòa Bình.',
  },
  {
    year: '1958–1960',
    title: 'Xây dựng cơ sở kiên cố đầu tiên',
    detail:
      'Đầu tư khu nhà gạch ngói kiên cố trực thuộc Ty Y tế với đội ngũ ban đầu khoảng 60 cán bộ, y bác sĩ.',
  },
  {
    year: '1991',
    title: 'Tái lập tỉnh · Quy mô 200 giường bệnh',
    detail:
      'Đổi tên thành Bệnh viện tỉnh Hòa Bình, từng bước mở rộng các chuyên khoa nội, ngoại, sản, nhi cơ bản.',
  },
  {
    year: '01/11/2004',
    title: 'Chính thức mang tên Bệnh viện Đa khoa tỉnh Hòa Bình',
    detail:
      'Theo Quyết định số 2168/QĐ-UB của UBND tỉnh; chọn ngày 01/01 hằng năm làm Ngày truyền thống của Bệnh viện.',
  },
  {
    year: '2006–2007',
    title: 'Khánh thành khu Kỹ thuật cao viện trợ Nhật Bản',
    detail:
      'Bước ngoặt hiện đại hóa hạ tầng y tế với khu phẫu thuật, hồi sức, chẩn đoán hình ảnh trung tâm (Nhà B3) và hệ thống cầu nối.',
  },
  {
    year: '2025–12/2026',
    title: 'Bệnh viện Đa khoa Hạng I · 935 giường thực kê & 45 khoa phòng',
    detail:
      'Hoàn thiện mô hình bệnh viện thông minh tại Đường Cù Chính Lan, Phường Hòa Bình, làm chủ hàng nghìn kỹ thuật tuyến trung ương.',
  },
];

export const PATIENT_CHECKUP_STEPS: CheckupStep[] = [
  {
    step: 1,
    title: 'Tiếp đón & Lấy số thứ tự',
    detail:
      'Vào Cổng số 1 (ô tô) hoặc Cổng số 2 (xe máy). Xuất trình CCCD gắn chip / VNeID / thẻ BHYT (VssID) tại quầy tiếp đón.',
    blockId: 'A2',
    blockLabel: 'Nhà A2 · Khám bệnh',
  },
  {
    step: 2,
    title: 'Khám lâm sàng chuyên khoa',
    detail:
      'Thăm khám với bác sĩ tại Khoa Khám bệnh (A2) hoặc chọn bác sĩ/gói tầm soát tại khu Khám theo yêu cầu (A6).',
    blockId: 'A6',
    blockLabel: 'Nhà A6 · Khám yêu cầu',
  },
  {
    step: 3,
    title: 'Thực hiện Cận lâm sàng & Thanh toán QR',
    detail:
      'Chụp X-Quang, CT, siêu âm, xét nghiệm tại Nhà B3 hoặc chụp MRI tại Nhà B16; hỗ trợ thanh toán quét mã QR nhanh gọn.',
    blockId: 'B3',
    blockLabel: 'Nhà B3 · CĐHA & XN',
  },
  {
    step: 4,
    title: 'Nhận kết luận, lĩnh thuốc hoặc nhập viện',
    detail:
      'Quay lại phòng khám nhận đơn thuốc tại Nhà thuốc bệnh viện (TH) hoặc di chuyển qua cầu nối vào các khối điều trị B5–B9.',
    blockId: 'TH',
    blockLabel: 'Nhà thuốc (TH)',
  },
];

export const GUIDED_3D_TOUR_STOPS: GuidedTourStop[] = [
  {
    id: 'tour-overview',
    title: 'Toàn cảnh khuôn viên 3,9 ha bên bờ Sông Đà',
    subtitle: 'Điểm dừng 1/6 · Tổng quan 1948–2026',
    description:
      'Bệnh viện Đa khoa Hòa Bình tọa lạc ngay mặt tiền Đường Cù Chính Lan, cách Cầu Hữu Nghị chưa đầy 300 m, quy hoạch đồng bộ 33 khối nhà và 7 cầu nối trên cao.',
    cameraPreset: 'overview',
    videoId: 'z3uoTwtuowU',
    highlightFact: '935 giường thực kê · 45 khoa phòng · Hạng I',
  },
  {
    id: 'tour-gate1',
    title: 'Cổng số 1, Hòn non bộ & Khu tiếp đón A2 – A6',
    subtitle: 'Điểm dừng 2/6 · Trục vào chính & Cấp cứu 24/7',
    description:
      'Lối ô tô và xe cấp cứu rẽ trực tiếp qua điểm mở dải phân cách Đường Cù Chính Lan. Bên trái là Khoa Khám bệnh (A2), Khám theo yêu cầu (A6) và Hồi sức Cấp cứu (B4).',
    cameraPreset: 'gate1',
    blockId: 'A2',
    videoId: 'maL7QKC7-68',
    highlightFact: 'Tiếp đón CCCD/VNeID · Khám yêu cầu chọn bác sĩ',
  },
  {
    id: 'tour-b3',
    title: 'Nhà B3 · Trái tim Kỹ thuật cao & Cầu nối trung tâm',
    subtitle: 'Điểm dừng 3/6 · 4 tầng: CĐHA – Xét nghiệm – ICU – Phẫu thuật',
    description:
      'Tòa nhà 4 tầng nằm ngay chính diện Hòn non bộ: Tầng 1 là Chẩn đoán hình ảnh (CĐHA) và khu Nội soi tiêu hóa – Thăm dò chức năng; Tầng 2 gồm Hóa sinh, Vi sinh, Huyết học; Tầng 3 là Hồi sức tích cực 1 và Hồi sức tích cực 2 (ICU 1–2); Tầng 4 là Khoa Phẫu thuật Gây mê hồi sức.',
    cameraPreset: 'cluster_b3_b8_b6',
    blockId: 'B3',
    videoId: 'u346db8zChQ',
    highlightFact: 'Kết nối cầu trên cao hình chữ T sang B8, B6, B4 & A1',
  },
  {
    id: 'tour-b8',
    title: 'Nhà B8 (5 tầng) · Khối Ngoại khoa & Phục hồi chức năng',
    subtitle: 'Điểm dừng 4/6 · Bố cục lệch trái sau Nhà B3',
    description:
      'Khối điều trị ngoại khoa 5 tầng gồm: Tầng 1 là Khoa Vật lý trị liệu – Phục hồi chức năng; Tầng 2 là Khoa Chấn thương chỉnh hình; Tầng 3 là Khoa Ngoại tiết niệu & Nam học; Tầng 4 là Khoa Ngoại tổng hợp; Tầng 5 là Khoa Ngoại thần kinh. Khoa Ung bướu điều trị tại tòa Nhà B5 riêng phía sau B6.',
    cameraPreset: 'cluster_b3_b8_b6',
    blockId: 'B8',
    videoId: 'G052ovTxe8U',
    highlightFact: 'Phẫu thuật nội soi, tán sỏi laser & chấn thương chỉnh hình',
  },
  {
    id: 'tour-b6',
    title: 'Nhà B6 (5 tầng) · Sản – Nhi – Răng Hàm Mặt – Mắt – TMH',
    subtitle: 'Điểm dừng 5/6 · Cánh phải khối điều trị chính',
    description:
      'Tòa nhà 5 tầng chuyên sâu chăm sóc mẹ và bé (Khoa Nhi, Sơ sinh, Phụ sản) cùng các chuyên khoa Tai Mũi Họng, Mắt và Răng Hàm Mặt.',
    cameraPreset: 'cluster_b3_b8_b6',
    blockId: 'B6',
    videoId: '9uxUAxDXfOA',
    highlightFact: 'Nội soi mũi xoang · Chăm sóc sơ sinh & sản khoa',
  },
  {
    id: 'tour-b7b5',
    title: 'Cụm Nhà B7, B9 & B5 · Tim mạch, Lọc máu & Ung bướu',
    subtitle: 'Điểm dừng 6/6 · Khu điều trị nội khoa chuyên sâu',
    description:
      'Trục sau yên tĩnh quy tụ Khoa Nội tim mạch (Tầng 4 Nhà B7), các đơn nguyên lọc máu – Thận nhân tạo (Tầng 1 Nhà B7 và Nhà B9) cùng tòa Nhà B5 chuyên biệt điều trị Ung bướu. Khoa Y, dược học cổ truyền nằm riêng tại Nhà B13.',
    cameraPreset: 'overview',
    blockId: 'B7',
    videoId: 'N4ojPOFV_ew',
    highlightFact: 'Can thiệp tim mạch · Lọc máu · Hóa trị & điều trị đích',
  },
];

export function getYoutubeThumbnail(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

export function getYoutubeEmbedUrl(videoId: string, autoplay = true): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1${autoplay ? '&autoplay=1' : ''}`;
}

export function getYoutubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

export function getVideosForBlock(blockId: string): HospitalYouTubeVideo[] {
  return HOSPITAL_YOUTUBE_VIDEOS.filter((v) => v.blockId === blockId);
}

export function getVideoById(videoId: string): HospitalYouTubeVideo | undefined {
  return HOSPITAL_YOUTUBE_VIDEOS.find((v) => v.id === videoId);
}
