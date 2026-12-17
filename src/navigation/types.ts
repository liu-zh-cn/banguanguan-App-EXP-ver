import { Role } from '../api/types';

export type RootStackParamList = {
  Welcome: undefined;
  Login: undefined;
  Register: { role?: Role; from?: string } | undefined;
  Privacy: { tab?: 'privacy' | 'agreement' } | undefined;
  CreateClass: undefined;
  EditProfile: { role?: Role } | undefined;
  Settings: undefined;
  ScreenBroadcast: undefined;
  Timetable: undefined;
  TeacherStats: undefined;
  TeacherClass: undefined;
  TeacherStudentProfile: { openid: string; name?: string };
  TeacherHomework: undefined;
  TeacherHomeworkSubmissions: { homeworkId: string; title?: string };
  TeacherScorePublish: undefined;
  TeacherScoreInput: { examId: string; name?: string };
  TeacherBroadcast: undefined;
  TeacherReviews: undefined;
  TeacherMine: undefined;
  StudentHomework: undefined;
  StudentScore: undefined;
  StudentReview: undefined;
  StudentMine: undefined;
};

