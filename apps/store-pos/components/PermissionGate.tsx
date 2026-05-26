import { usePermission } from "@/contexts/PermissionContext";

interface BasePermissionProps {
    children: React.ReactNode;
    errorFallback: React.ReactNode;
    loadingFallback: React.ReactNode;
}


interface PermissionGateProps extends BasePermissionProps {
    action: string;
    feature: string;
}

export const PermissionGate = ({
    action, 
    feature, 
    children, 
    errorFallback = "You do not have permission to view this content.", 
    loadingFallback = "Loading permissions..." 
}: PermissionGateProps ) => {
    const { hasPermission, loading } = usePermission();
    if (loading) {
        return <>{loadingFallback}</>;
    }
    if (!hasPermission(action, feature)) {
        return <>{errorFallback}</>;
    }
    return <>{children}</>;
}

interface FeatureGateProps extends BasePermissionProps {
    feature: string;
}
export const ViewFeatureGate = ({
    feature, 
    children, 
    errorFallback, 
    loadingFallback
}: FeatureGateProps) => {
    return <PermissionGate action="view" feature={feature} errorFallback={errorFallback} loadingFallback={loadingFallback}>
        {children}
    </PermissionGate>
}

export const EditFeatureGate = ({
    feature, 
    children, 
    errorFallback, 
    loadingFallback
}: FeatureGateProps) => {
    return <PermissionGate action="edit" feature={feature} errorFallback={errorFallback} loadingFallback={loadingFallback}>
        {children}
    </PermissionGate>
}