import {useState} from 'react';

function useCustomAlert() {
    const [alertVisible, setAlertVisible] = useState(false);
    const [alertTitle, setAlertTitle] = useState('');
    const [alertMessage, setAlertMessage] = useState('');
    const [onAlertDismiss, setOnAlertDismiss] = useState<(() => void) | undefined>(undefined);
    const [alertType, setAlertType] = useState<'info' | 'success' | 'error' | 'warning'>('info');
    const [alertButtons, setAlertButtons] = useState<Array<{text: string; onPress?: () => void; style?: 'default' | 'cancel' | 'destructive'}>>([]);

    const showAlert = ({
        title,
        message,
        type,
        buttons,
        onDismiss,
    }: {
        title: string;
        message: string;
        type?: 'info' | 'success' | 'error' | 'warning';
        onDismiss?: () => void;
        buttons?: Array<{ text: string; onPress?: () => void; style?: 'default' | 'cancel' | 'destructive' }>;
    }) => {
        setAlertTitle(title);
        setAlertMessage(message);
        setAlertType(type || 'info');
        setOnAlertDismiss(() => onDismiss);
        setAlertButtons(buttons && buttons.length > 0 ? buttons : [{ text: 'OK' }]);
        setAlertVisible(true);
    };

    const hideAlert = () => {
        setAlertVisible(false);
        if (onAlertDismiss && typeof onAlertDismiss === 'function') {
            onAlertDismiss();
        }
    };

    return {
        alertVisible,
        alertTitle,
        alertMessage,
        alertType,
        alertButtons,
        showAlert,
        hideAlert,
    };
}
export default useCustomAlert;