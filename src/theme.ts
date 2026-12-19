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
export interface ThemeColors {
  primary: string;
  primaryDeep: string;
  primaryLight: string;
  accent: string;
  warn: string;
  danger: string;
  brand2: string;
  text: string;
  textSub: string;
  text2: string;
  text3: string;
  card: string;
  page: string;
  line: string;
  line2: string;
  fill: string;
  fill2: string;
  fill3: string;
  tint: string;
  white: string;
  barBg: string;
  inputBg: string;
  overlay: string;
  hero: [string, string];
  heroWelcome: [string, string, string];
  tagBlueBg: string;
  tagBlueText: string;
  tagGreenBg: string;
  tagGreenText: string;
  tagOrangeBg: string;
  tagOrangeText: string;
  tagRedBg: string;
  tagRedText: string;
}

export const lightColors: ThemeColors = {
  primary: '#5B7CFF',
  primaryDeep: '#3D5AFE',
  primaryLight: '#EAEEFF',
  accent: '#24C8A0',
  warn: '#FFB020',
  danger: '#FF5A5F',
  brand2: '#7E5BFF',
  text: '#1F2430',
  textSub: '#8A90A2',
  text2: '#6B7180',
  text3: '#A6ABC0',
  card: '#FFFFFF',
  page: '#F5F6FA',
  line: '#F2F3F7',
  line2: '#C7CBDA',
  fill: '#F0F2F8',
  fill2: '#EEF0F5',
  fill3: '#F7F8FC',
  tint: '#F3EEFF',
  white: '#FFFFFF',
  barBg: 'rgba(255,255,255,0.95)',
  inputBg: '#F7F8FC',
  overlay: 'rgba(16,20,32,0.48)',
  hero: ['#5B7CFF', '#7E5BFF'],
  heroWelcome: ['#5B7CFF', '#7E5BFF', '#9B5BFF'],
  tagBlueBg: '#EAEEFF',
  tagBlueText: '#3D5AFE',
  tagGreenBg: '#D8F6EE',
  tagGreenText: '#0F9D77',
  tagOrangeBg: '#FFF0D6',
  tagOrangeText: '#D98A00',
  tagRedBg: '#FFE1E2',
  tagRedText: '#E23B41',
};

export const darkColors: ThemeColors = {
  primary: '#7D95FF',
  primaryDeep: '#9DB0FF',
  primaryLight: '#232C45',
  accent: '#35D6AE',
  warn: '#FFC24D',
  danger: '#FF8A8E',
  brand2: '#9A82FF',
  text: '#E8EBF3',
  textSub: '#98A1B6',
  text2: '#AEB6C8',
  text3: '#8B93A8',
  card: '#1B1F29',
  page: '#12151C',
  line: '#2A2F3D',
  line2: '#3B4252',
  fill: '#232836',
  fill2: '#1F2430',
  fill3: '#1C212B',
  tint: '#2A2340',
  white: '#FFFFFF',
  barBg: 'rgba(27,31,41,0.96)',
  inputBg: '#202531',
  overlay: 'rgba(0,0,0,0.62)',
  hero: ['#33407F', '#3E2F82'],
  heroWelcome: ['#2F3B75', '#3A2C7A', '#4A3080'],
  tagBlueBg: '#232C45',
  tagBlueText: '#9DB0FF',
  tagGreenBg: '#14312A',
  tagGreenText: '#4FE0B6',
  tagOrangeBg: '#352914',
  tagOrangeText: '#FFC24D',
  tagRedBg: '#3A1C1F',
  tagRedText: '#FF8A8E',
};

