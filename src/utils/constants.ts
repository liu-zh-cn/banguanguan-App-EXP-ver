export const TYPE_MAP: Record<string, { color: string; tag: 'blue' | 'green' | 'orange' }> = {
  进步: { color: '#5B7CFF', tag: 'blue' },
  表扬: { color: '#24C8A0', tag: 'green' },
  建议: { color: '#FFB020', tag: 'orange' },
};

export const PALETTE = ['#5B7CFF', '#24C8A0', '#FFB020', '#7E5BFF', '#FF5A5F', '#00B8D9'];
export const DEFAULT_SUBJECTS = ['语文', '数学', '英语', '物理', '化学', '生物'];
export const FULL_SCORES = [100, 120, 150, 200];
export const GRADES = [
  '一年级', '二年级', '三年级', '四年级', '五年级', '六年级',
  '初一', '初二', '初三', '高一', '高二', '高三',
];
export const REVIEW_TYPES = ['表扬', '进步', '建议'] as const;
export const DAYS = ['周一', '周二', '周三', '周四', '周五'];
export const PERIODS = 8;

