import React, { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Text, View, ViewStyle } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import { IReduxState } from '../../../app/types';
import Button from '../../../base/ui/components/native/Button';
import { BUTTON_TYPES } from '../../../base/ui/constants.native';
import { forgetSavedLogin } from '../../../saved-login/actions';

import FormSection from './FormSection';
import styles from './styles';

const SavedLoginSection = () => {
    const { t } = useTranslation();
    const dispatch = useDispatch();
    const logins = useSelector((state: IReduxState) => state['features/saved-login']?.logins ?? {});
    const entries = Object.entries(logins);

    const onForget = useCallback((server: string) => () => {
        Alert.alert(
            t('settingsView.alertTitle'),
            t('settingsView.forgetSavedLoginConfirm', { server }),
            [
                {
                    onPress: () => dispatch(forgetSavedLogin(server)),
                    text: t('settingsView.alertOk')
                },
                {
                    text: t('settingsView.alertCancel')
                }
            ]
        );
    }, [ dispatch, t ]);

    return (
        <FormSection
            label = 'settingsView.savedLogin'>
            {
                entries.length === 0
                    ? (
                        <Text style = { styles.text }>
                            { t('settingsView.savedLoginNone') }
                        </Text>
                    )
                    : entries.map(([ server, { jid } ]) => (
                        <View
                            key = { server }
                            style = { styles.savedLoginItem as ViewStyle }>
                            <Text style = { styles.text }>{ server }</Text>
                            <Text style = { styles.text }>{ jid }</Text>
                            <Button
                                accessibilityLabel = 'settingsView.forgetSavedLogin'
                                labelKey = 'settingsView.forgetSavedLogin'
                                onClick = { onForget(server) }
                                style = { styles.savedLoginButton }
                                type = { BUTTON_TYPES.DESTRUCTIVE } />
                        </View>
                    ))
            }
        </FormSection>
    );
};

export default SavedLoginSection;
