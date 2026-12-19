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
import { NavigationProp, ParamListBase } from '@react-navigation/native';
import { useCallback, useEffect, useRef } from 'react';
import { Alert } from 'react-native';

export function useUnsavedChangesGuard(
  navigation: NavigationProp<ParamListBase>,
  dirty: boolean,
  message: string
) {
  const dirtyRef = useRef(dirty);
  const bypassRef = useRef(false);
  dirtyRef.current = dirty;

  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (event: any) => {
      if (!dirtyRef.current || bypassRef.current) return;
      event.preventDefault();
      Alert.alert('内容还没保存', message, [
        { text: '继续编辑', style: 'cancel' },
        {
          text: '放弃离开',
          style: 'destructive',
          onPress: () => {
            bypassRef.current = true;
            navigation.dispatch(event.data.action);
          },
        },
      ]);
    });
    return unsubscribe;
  }, [message, navigation]);

  return useCallback(() => {
    bypassRef.current = true;
  }, []);
}

