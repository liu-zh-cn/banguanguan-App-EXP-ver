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

