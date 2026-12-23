package digital.zeppelinlabs.aitbaar.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(
    entities = [
        UserEntity::class,
        OrganizerProfileEntity::class,
        EventEntity::class,
        EventDayEntity::class,
        TicketTypeEntity::class,
        ParticipantEntity::class,
        RegistrationEntity::class,
        AttendanceEntity::class,
        CertificateTemplateEntity::class,
        CertificateEntity::class,
        AuditLogEntity::class,
        CounterEntity::class,
        OfflineEventEntity::class,
        OfflineEventDayEntity::class,
        OfflineGuestEntity::class,
        OfflineAttendanceEntity::class,
        PendingMutationEntity::class
    ],
    version = 2,
    exportSchema = false
)
abstract class AitbaarDatabase : RoomDatabase() {
    abstract fun dao(): AitbaarDao
    abstract fun offlineSyncDao(): OfflineSyncDao

    companion object {
        @Volatile private var instance: AitbaarDatabase? = null

        fun getInstance(context: Context): AitbaarDatabase =
            instance ?: synchronized(this) {
                instance ?: Room.databaseBuilder(
                    context.applicationContext,
                    AitbaarDatabase::class.java,
                    "aitbaar.db"
                ).fallbackToDestructiveMigration(true).build().also { instance = it }
            }
    }
}
