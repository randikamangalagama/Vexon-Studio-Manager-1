import { useState } from "react";
import { Link } from "wouter";
import { useGetOrdersCalendar, getGetOrdersCalendarQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import { Camera, Video } from "lucide-react";

export default function CalendarView() {
  const [date, setDate] = useState<Date | undefined>(new Date());
  
  // Get data for the selected month
  const month = date ? date.getMonth() + 1 : new Date().getMonth() + 1;
  const year = date ? date.getFullYear() : new Date().getFullYear();

  const { data: calendarDays, isLoading } = useGetOrdersCalendar(
    { month, year },
    { query: { queryKey: getGetOrdersCalendarQueryKey({ month, year }) } }
  );

  // Create a map of dates with orders for custom rendering
  const bookedDatesStr = calendarDays?.filter(day => day.count > 0).map(day => day.date) || [];
  
  const selectedDateStr = date ? format(date, 'yyyy-MM-dd') : null;
  const selectedDayData = calendarDays?.find(d => d.date === selectedDateStr);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Calendar</h1>
        <p className="text-muted-foreground mt-2">View your scheduled shoots and events.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <Card className="lg:col-span-1 border-none shadow-none bg-card/50">
          <CardContent className="p-0">
            <Calendar
              mode="single"
              selected={date}
              onSelect={setDate}
              onMonthChange={setDate}
              className="rounded-xl border bg-card p-4 w-full h-full [&_.rdp-day]:w-10 [&_.rdp-day]:h-10 [&_.rdp-day]:text-lg"
              modifiers={{
                booked: (d) => bookedDatesStr.includes(format(d, 'yyyy-MM-dd'))
              }}
              modifiersStyles={{
                booked: { 
                  fontWeight: 'bold', 
                  borderBottom: '2px solid hsl(var(--primary))' 
                }
              }}
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>
              {date ? format(date, 'EEEE, MMMM d, yyyy') : 'Select a date'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="animate-pulse py-8 text-center text-muted-foreground">Loading schedule...</div>
            ) : !selectedDayData || selectedDayData.count === 0 ? (
              <div className="text-center py-16 text-muted-foreground border-2 border-dashed border-border rounded-xl">
                No events scheduled for this date.
              </div>
            ) : (
              <div className="space-y-4">
                {selectedDayData.orders.map(order => (
                  <Link key={order.id} href={`/orders/${order.id}`} className="flex items-center justify-between p-4 rounded-lg border bg-background hover:border-primary/50 transition-colors block cursor-pointer group">
                    <div className="flex gap-4">
                      <div className="text-center min-w-[80px] border-r pr-4 border-border">
                        <div className="font-bold text-lg">{order.eventTime || 'TBD'}</div>
                        <div className="text-xs text-muted-foreground uppercase">{order.duration ? `${order.duration}h` : ''}</div>
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          {order.serviceType === 'photography' ? 
                            <Camera className="w-4 h-4 text-primary" /> : 
                            <Video className="w-4 h-4 text-purple-500" />
                          }
                          <span className="font-semibold group-hover:text-primary transition-colors">{order.clientName}</span>
                        </div>
                        <div className="text-sm">{order.subType}</div>
                        {order.eventLocation && <div className="text-sm text-muted-foreground mt-1">{order.eventLocation}</div>}
                      </div>
                    </div>
                    <div>
                      <Badge variant={order.status === 'completed' ? 'default' : order.status === 'pending' ? 'outline' : 'secondary'}>
                        {order.status.replace('_', ' ').toUpperCase()}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
