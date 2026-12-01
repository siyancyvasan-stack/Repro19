import React, { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { FactoryLayout } from "../components/layout/FactoryLayout";
import { factoryApi } from "../services/factoryApi";
import {
  AnyRow,
  Card,
  Empty,
  Heading,
  date,
  statusTone,
  titleCase,
} from "../components/factory/portalShared";

export const NotificationsContent = () => {
  const [items, setItems] = useState<AnyRow[]>([]);

  const refresh = () => factoryApi.notifications().then(setItems);

  useEffect(() => {
    void refresh();
  }, []);

  return (
    <div className="space-y-5">
      <Heading
        icon={Bell}
        title="Notifications"
        subtitle="Factory workflow alerts and operational exceptions"
      />
      <Card className="divide-y divide-slate-100 overflow-hidden">
        {!items.length ? (
          <Empty label="No notifications yet" />
        ) : (
          items.map((item) => (
            <button
              key={item.id}
              onClick={() => void factoryApi.markRead(item.id).then(refresh)}
              className={`flex w-full items-start gap-4 p-5 text-left transition-colors ${
                item.readAt ? "bg-white hover:bg-slate-50" : "bg-indigo-50/50 hover:bg-indigo-50/80"
              }`}
            >
              <span className={`rounded-xl p-2 shrink-0 ${statusTone(item.type)}`}>
                <Bell className="h-4 w-4" />
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between gap-3 items-baseline">
                  <b className="text-sm text-slate-900 truncate">{item.title}</b>
                  <span className="text-xs text-slate-400 whitespace-nowrap">
                    {date(item.createdAt)}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-600 break-words">{item.message}</p>
                <p className="mt-2 text-[10px] font-bold uppercase text-indigo-600">
                  {titleCase(item.type)}
                </p>
              </div>
            </button>
          ))
        )}
      </Card>
    </div>
  );
};

export const NotificationsPage = () => {
  return (
    <FactoryLayout>
      <NotificationsContent />
    </FactoryLayout>
  );
};

export default NotificationsPage;
