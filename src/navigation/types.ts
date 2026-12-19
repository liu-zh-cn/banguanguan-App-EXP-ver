// Copyright (C) 2026 刘睦辰
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with this program.  If not, see <https://www.gnu.org/licenses/>.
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

