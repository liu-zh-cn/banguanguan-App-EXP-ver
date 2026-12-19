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
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card, SegmentControl, StackPage } from '../components/ui';
import { RootStackParamList } from '../navigation/types';
import { useTheme } from '../themeContext';

type Props = NativeStackScreenProps<RootStackParamList, 'Privacy'>;

const PRIVACY_SECTIONS = [
  {
    title: '一、引言',
    paragraphs: [
      '班管管 App 是一款面向中小学班主任的班级内部管理工具，用于作业发布、成绩登记、班级统计与班级事务通知。我们深知个人信息对你的重要性，并会尽力保护你的个人信息安全可靠。',
      '本政策说明我们收集哪些信息、为何收集、如何保存，以及你享有的权利。请你在使用前仔细阅读；你勾选同意或实际使用，即表示你已同意本政策。',
    ],
  },
  {
    title: '二、我们收集的信息',
    paragraphs: [
      '我们仅收集实现班级管理功能所必需的信息：姓名、所在班级、性别、学号、个性签名、任教学科、教师职务，以及你在使用作业功能时主动选择上传的图片。',
      'App 版使用本机随机生成的账号标识和账号恢复码识别登录身份，替代微信 openid；不收集手机号、邮箱、身份证号、人脸、指纹、精确位置、通讯录、银行卡或支付信息。',
    ],
  },
  {
    title: '三、信息的存储与保护',
    paragraphs: [
      '你的信息存储在班管管自托管 API 服务所使用的 SQLite 数据库与文件目录中，由部署者自行管理。正式部署建议启用 HTTPS、限制服务器访问权限并定期备份。',
      '每条业务数据均带班级标识，服务端查询一律按当前账号身份反查所属班级并过滤；学生仅能查看本人作业、成绩与点评；资料修改采用服务端字段白名单，前端无法越权修改身份或班级归属。',
      '数据保留期限为你使用本服务期间。清空对应字段或联系管理员可删除相关信息。',
    ],
  },
  {
    title: '四、共享、转让与公开披露',
    paragraphs: [
      '我们不会向任何第三方出售、出租、共享或转让你的个人信息。除取得你的明确同意，或法律法规、司法机关依法要求外，不会对外披露。本应用不使用广告，也不会将信息用于用户画像或商业推广。',
    ],
  },
  {
    title: '五、你的权利',
    paragraphs: [
      '查阅与更正：在「编辑资料」中查看和修改姓名、性别、学号、任教学科、职务、个性签名等资料。',
      '删除与注销：清空对应字段即可删除该项信息；如需删除全部数据，可通过下方联系方式提出申请。',
    ],
  },
  {
    title: '六、未成年人保护',
    paragraphs: [
      '本应用面向教师与学生使用。若使用者为未成年人，请在监护人指导下使用，并由监护人同意本政策。我们不会主动收集未成年人的额外信息。',
    ],
  },
  {
    title: '七、联系我们',
    paragraphs: [
      '开发者：班管管项目开发者\n联系邮箱：liu20250115@outlook.com\n联系电话：13451439399',
      '我们将在收到请求后 15 个工作日内答复。',
    ],
  },
];

const AGREEMENT_SECTIONS = [
  {
    title: '一、协议范围',
    paragraphs: ['本协议是你与班管管开发者之间关于使用班管管 App 所订立的协议。本应用是一款面向中小学班主任的班级内部管理工具，提供作业管理、成绩登记、班级统计与班级事务通知等功能。'],
  },
  {
    title: '二、账号与身份',
    paragraphs: [
      'App 版使用本机生成的账号标识与账号恢复码登录，无需密码。账号恢复码相当于登录凭证，请勿泄露给他人；因你保管不善导致的后果由你自行承担。',
      '你应如实填写姓名、班级等资料，不得冒用他人身份或加入非本人所在班级。',
      '老师可创建班级并生成邀请码，学生凭邀请码加入班级；老师申请加入其他老师创建的班级时，须经班主任审核。',
    ],
  },
  {
    title: '三、使用规范',
    paragraphs: [
      '你在使用时，应遵守法律法规及学校管理规定，不得发布违法、色情、暴力、侮辱、诽谤或其他不良信息；不得冒用他人身份、伪造成绩或作业信息；不得通过技术手段入侵、干扰或未经授权访问他人班级及数据。',
      '若违反上述规定，开发者有权视情节限制或终止向你提供服务，并保留追究法律责任的权利。',
    ],
  },
  {
    title: '四、服务内容与变更',
    paragraphs: ['我们持续改进应用，可能新增、调整或下线部分功能。因系统维护、升级、网络故障、不可抗力等原因导致服务中断的，我们将尽力及时恢复。'],
  },
  {
    title: '五、数据与免责声明',
    paragraphs: ['本应用仅作为班级管理辅助工具，不对成绩、作业等数据的最终准确性作出保证。请勿将本应用作为唯一的数据留存方式，重要数据建议自行备份。'],
  },
  {
    title: '六、联系我们',
    paragraphs: ['联系邮箱：liu20250115@outlook.com\n联系电话：13451439399'],
  },
];

export default function PrivacyScreen({ navigation, route }: Props) {
  const { colors } = useTheme();
  const [tab, setTab] = useState<'privacy' | 'agreement'>(route.params?.tab === 'agreement' ? 'agreement' : 'privacy');
  const sections = tab === 'agreement' ? AGREEMENT_SECTIONS : PRIVACY_SECTIONS;
  return (
    <StackPage title={tab === 'agreement' ? '用户服务协议' : '隐私政策'} onBack={() => navigation.goBack()}>
      <View style={{ paddingHorizontal: 14, paddingTop: 2 }}>
        <SegmentControl
          options={[
            { key: 'privacy', label: '隐私政策' },
            { key: 'agreement', label: '用户服务协议' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>
      <Card>
        <Text style={[styles.docTitle, { color: colors.text }]}>{tab === 'agreement' ? '班管管用户服务协议' : '班管管隐私政策'}</Text>
        <Text style={[styles.meta, { color: colors.textSub }]}>更新日期：2026 年 12 月 16 日　生效日期：2026 年 12 月 16 日</Text>
        {sections.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text style={[styles.heading, { color: colors.text }]}>{section.title}</Text>
            {section.paragraphs.map((paragraph, index) => (
              <Text key={index} style={[styles.paragraph, { color: colors.text2 }]}>{paragraph}</Text>
            ))}
          </View>
        ))}
      </Card>
    </StackPage>
  );
}

const styles = StyleSheet.create({
  docTitle: { fontSize: 19, fontWeight: '900', textAlign: 'center' },
  meta: { fontSize: 11, textAlign: 'center', marginTop: 7, marginBottom: 8 },
  section: { marginTop: 15 },
  heading: { fontSize: 15, fontWeight: '800', marginBottom: 7 },
  paragraph: { fontSize: 13, lineHeight: 22, marginBottom: 7 },
});

