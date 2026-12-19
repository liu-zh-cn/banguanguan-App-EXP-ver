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
import React from 'react';
import { testServer } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { TextPromptModal } from './Dialogs';

export function ServerSettingsModal({
  visible,
  onClose,
  onChanged,
}: {
  visible: boolean;
  onClose: () => void;
  onChanged?: () => void;
}) {
  const auth = useAuth();
  const { showToast } = useToast();
  return (
    <TextPromptModal
      visible={visible}
      title="API 服务器地址"
      description="模拟器可用默认地址；真机请填写运行后端电脑的局域网 IP，例如 http://192.168.1.20:8787"
      placeholder="http://192.168.1.20:8787"
      initialValue={auth.apiBase}
      onClose={onClose}
      onSubmit={async (value) => {
        const candidate = value.trim();
        if (!candidate) return '请输入服务器地址';
        const test = await testServer(candidate);
        if (!test.ok) return test.msg || '连接失败';
        const changed = await auth.changeServer(candidate);
        if (!changed.ok) return changed.msg || '切换服务器失败';
        showToast('服务器已连接');
        if (onChanged) setTimeout(onChanged, 0);
        return null;
      }}
    />
  );
}

